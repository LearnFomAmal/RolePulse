import { createSelector } from "@reduxjs/toolkit";
import type { RootState } from "../../app/store";
import { APPLICATION_STAGE_ORDER } from "./applications.types";
import type { Application, ApplicationStage } from "./applications.types";

const selectItems = (state: RootState) => state.applications.items;

export const selectApplicationsByStage = createSelector(
  [selectItems],
  (applications): Record<ApplicationStage, Application[]> => {
    const grouped = Object.fromEntries(
      APPLICATION_STAGE_ORDER.map((stage) => [stage, [] as Application[]])
    ) as Record<ApplicationStage, Application[]>;

    for (const application of applications) {
      if (!application.archivedAt) grouped[application.stage].push(application);
    }

    for (const stage of APPLICATION_STAGE_ORDER) {
      grouped[stage].sort(
        (left, right) =>
          left.position - right.position || left._id.localeCompare(right._id)
      );
    }
    return grouped;
  }
);

export const selectApplicationsInStage = createSelector(
  [selectApplicationsByStage, (_state: RootState, stage: ApplicationStage) => stage],
  (grouped, stage) => grouped[stage]
);

export const selectApplicationById = createSelector(
  [selectItems, (_state: RootState, id: string) => id],
  (applications, id) => applications.find((application) => application._id === id)
);

export const selectApplicationCountByStage = createSelector(
  [selectApplicationsByStage],
  (grouped): Record<ApplicationStage, number> =>
    Object.fromEntries(
      APPLICATION_STAGE_ORDER.map((stage) => [stage, grouped[stage].length])
    ) as Record<ApplicationStage, number>
);

export const selectApplicationCountForStage = createSelector(
  [selectApplicationsByStage, (_state: RootState, stage: ApplicationStage) => stage],
  (grouped, stage) => grouped[stage].length
);
