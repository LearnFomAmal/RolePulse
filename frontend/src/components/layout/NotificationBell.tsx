import { useEffect, useRef, useState } from "react";
import { Bell, Check, LoaderCircle } from "lucide-react";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { fetchNotificationsThunk, fetchUnreadCountThunk, markAllNotificationsReadThunk, markNotificationReadThunk } from "../../features/notifications/notifications.thunks";
import type { Notification } from "../../features/notifications/notifications.types";

const relativeTime = (value: string): string => {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Date unavailable";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["year", 31_536_000], ["month", 2_592_000], ["week", 604_800], ["day", 86_400], ["hour", 3_600], ["minute", 60]];
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  for (const [unit, size] of units) if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit);
  return formatter.format(seconds, "second");
};

function NotificationBell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(false);
  const [isOpen, setIsOpen] = useState(false);
  const userId = useAppSelector((state) => state.auth.user?.id);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const { items, unreadCount, listStatus, listError, markAllStatus, markAllError } = useAppSelector((state) => state.notifications);

  useEffect(() => { openRef.current = isOpen; }, [isOpen]);

  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    void dispatch(fetchUnreadCountThunk(userId));
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      void dispatch(fetchUnreadCountThunk(userId));
      if (openRef.current) void dispatch(fetchNotificationsThunk(userId));
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [dispatch, isAuthenticated, userId]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrapperRef.current?.contains(event.target)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setIsOpen(false); };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("pointerdown", onPointerDown); document.removeEventListener("keydown", onKeyDown); };
  }, [isOpen]);

  const toggle = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen) {
      if (!userId) return;
      void dispatch(fetchNotificationsThunk(userId));
      void dispatch(fetchUnreadCountThunk(userId));
    }
  };

  const handleNotificationClick = async (notification: Notification) => {
    setIsOpen(false);
    if (!notification.readAt) {
      if (!userId) return;
      try { await dispatch(markNotificationReadThunk({ userId, id: notification._id })).unwrap(); }
      catch { toast.error("Could not mark this notification as read."); }
    }
    if (notification.applicationId) {
      navigate("/applications", { state: { openApplicationId: notification.applicationId, section: "events" } });
    }
  };

  const markAll = async () => {
    if (!userId) return;
    try { await dispatch(markAllNotificationsReadThunk(userId)).unwrap(); }
    catch { /* Error is shown in the dropdown. */ }
  };

  if (!isAuthenticated || !userId) return null;

  return (
    <div ref={wrapperRef} className="relative">
      <button type="button" onClick={toggle} aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`} aria-expanded={isOpen} aria-haspopup="dialog" className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 shadow-sm transition-colors hover:bg-gray-50 hover:text-[#006D77] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006D77]">
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[#006D77] px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {isOpen && (
        <section role="dialog" aria-label="Notifications" className="absolute right-0 top-12 z-[60] flex max-h-[min(75vh,34rem)] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl sm:w-[24rem]">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-gray-900">Notifications</h2>
            <button type="button" onClick={() => void markAll()} disabled={unreadCount === 0 || markAllStatus === "loading"} className="text-xs font-semibold text-[#006D77] hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline">
              {markAllStatus === "loading" ? "Marking…" : "Mark all as read"}
            </button>
          </header>
          {markAllError && <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700" role="alert">{markAllError.message}</p>}
          <div className="min-h-0 overflow-y-auto">
            {listStatus === "loading" && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-gray-500" role="status"><LoaderCircle size={17} className="animate-spin text-[#006D77]" aria-hidden="true" /> Loading notifications…</div>
            ) : listStatus === "failed" && items.length === 0 ? (
              <div className="px-4 py-8 text-center" role="alert"><p className="text-sm text-red-700">{listError?.message ?? "Could not load notifications."}</p><button type="button" onClick={() => { if (userId) { void dispatch(fetchNotificationsThunk(userId)); void dispatch(fetchUnreadCountThunk(userId)); } }} className="mt-3 text-sm font-semibold text-[#006D77] hover:underline">Try again</button></div>
            ) : items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-gray-500">You’re all caught up.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {items.map((notification) => (
                  <li key={notification._id}>
                    <button type="button" onClick={() => void handleNotificationClick(notification)} className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-gray-50 ${notification.readAt ? "bg-white" : "bg-[#F0F8F8]"}`}>
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.readAt ? "bg-gray-300" : "bg-[#006D77]"}`} aria-label={notification.readAt ? "Read" : "Unread"} />
                      <span className="min-w-0 flex-1"><span className={`block break-words text-sm ${notification.readAt ? "font-medium text-gray-700" : "font-semibold text-gray-900"}`}>{notification.title}</span>{notification.body && <span className="mt-1 block break-words text-xs leading-5 text-gray-500">{notification.body}</span>}<span className="mt-1.5 block text-[11px] text-gray-400">{relativeTime(notification.createdAt)}</span></span>
                      {notification.readAt && <Check size={14} className="mt-1 shrink-0 text-gray-300" aria-hidden="true" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default NotificationBell;
