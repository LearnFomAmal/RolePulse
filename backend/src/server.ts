import 'dotenv/config';
import app from './app.js';
import connectDB from './config/database.js';
import { startReminderScheduler } from './modules/notifications/reminder-scheduler.js';
const PORT = process.env.PORT || 5000;

const startServer = async () :Promise<void> => {
    try {
        await connectDB();
        startReminderScheduler();
        app.listen(PORT, () =>{
    console.log(`Server is running on port ${PORT}`)
})

    } catch (error) {
        console.error('Error starting the server:', error);
        process.exit(1);
    }
}

startServer();
