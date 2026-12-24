import { Server } from 'http';
import cron, { ScheduledTask } from 'node-cron';
import app from './app';
import config from './app/config';
import { AppointmentService } from './app/modules/Appointment/appointment.service';
import prisma from './shared/prisma';

let server: Server;
let unpaidCleanupTask: ScheduledTask | null = null;
let isShuttingDown = false;

const shutdown = async (signal: string, exitCode = 0) => {
    if (isShuttingDown) {
        return;
    }

    isShuttingDown = true;
    console.info(`${signal} received. Shutting down gracefully...`);

    if (unpaidCleanupTask) {
        unpaidCleanupTask.stop();
    }

    if (server) {
        await new Promise<void>((resolve, reject) => {
            server.close((error) => {
                if (error) {
                    reject(error);
                    return;
                }

                resolve();
            });
        });
    }

    await prisma.$disconnect();
    console.info("Server closed!");
    process.exit(exitCode);
};

async function main() {
    server = app.listen(config.port, () => {
        console.log("Server is running on port ", config.port);
    });

    // Automatically cancel abandoned unpaid bookings older than 30 minutes and free their slots
    unpaidCleanupTask = cron.schedule('*/5 * * * *', () => {
        void AppointmentService.cancelUnpaidAppointments().catch((err) => {
            console.error('[Cron:cancelUnpaidAppointments] Failed:', err);
        });
    });

    process.on('SIGTERM', () => {
        void shutdown('SIGTERM');
    });

    process.on('SIGINT', () => {
        void shutdown('SIGINT');
    });

    process.on('uncaughtException', (error) => {
        console.error(error);
        void shutdown('uncaughtException', 1);
    });

    process.on('unhandledRejection', (error) => {
        console.error(error);
        void shutdown('unhandledRejection', 1);
    });
};

if (!process.env.VERCEL) {
    main().catch((error) => {
        console.error(error);
        void prisma.$disconnect().finally(() => process.exit(1));
    });
}

export default app;
