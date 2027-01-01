import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { RequestContextMiddleware } from './common/middleware/request-context.middleware.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { AppointmentsModule } from './modules/appointments/appointments.module.js';
import { ClientsModule } from './modules/clients/clients.module.js';
import { BlogsModule } from './modules/blogs/blogs.module.js';
import { FaqsModule } from './modules/faqs/faqs.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { DocumentsModule } from './modules/documents/documents.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { CalendarModule } from './modules/calendar/calendar.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { ChatbotModule } from './modules/chatbot/chatbot.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { WebhooksModule } from './modules/webhooks/webhooks.module.js';
import { WhatsAppModule } from './modules/whatsapp/whatsapp.module.js';
import { ContactModule } from './modules/contact/contact.module.js';
import { ClientUpdatesModule } from './modules/client-updates/client-updates.module.js';
import { SwitchesModule } from './modules/switches/switches.module.js';
import { EnquiriesModule } from './modules/enquiries/enquiries.module.js';
import { ExtrasModule } from './modules/extras/extras.module.js';
import { StaffTasksModule } from './modules/staff-tasks/staff-tasks.module.js';
import { AttendanceModule } from './modules/attendance/attendance.module.js';
import { PrivateNotesInterceptor } from './common/interceptors/private-notes.interceptor.js';
import { AuditInterceptor } from './common/interceptors/audit.interceptor.js';
import { PortalModule } from './modules/portal/portal.module.js';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AutomationsModule } from './modules/automations/automations.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),

    // Event Emitter for n8n domain events
    EventEmitterModule.forRoot({
      wildcard: true,
      delimiter: '.',
      maxListeners: 20,
    }),

    // Rate limiting
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [{
          ttl: Number(config.get('THROTTLE_TTL', 60000)),
          limit: Number(config.get('THROTTLE_LIMIT', 100)),
        }],
      }),
    }),

    // Prisma
    PrismaModule,

    // Feature Modules
    AuthModule,
    UsersModule,
    AppointmentsModule,
    ClientsModule,
    BlogsModule,
    FaqsModule,
    PaymentsModule,
    DocumentsModule,
    NotificationsModule,
    AuditLogsModule,
    AnalyticsModule,
    CalendarModule,
    SettingsModule,
    ChatbotModule,
    SearchModule,
    WebhooksModule,
    WhatsAppModule,
    PortalModule,
    ContactModule,
    ClientUpdatesModule,
    SwitchesModule,
    ExtrasModule,
    EnquiriesModule,
    StaffTasksModule,
    AttendanceModule,
    AutomationsModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: PrivateNotesInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
