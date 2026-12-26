import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { salonStore } from "./salon-store";

export const getSalonInfoTool = tool(
  async () =>
    JSON.stringify({
      hoursPolicy: salonStore.hoursPolicy,
      services: salonStore.listServices(),
    }),
  {
    name: "get_salon_services_and_policies",
    description:
      "Retrieve salon opening hours, cancellation/deposit rules, patch-test policy, service durations, prices, and allowed stylists.",
    schema: z.object({}),
  }
);

export const checkAvailabilityTool = tool(
  async (input) => JSON.stringify(salonStore.findAvailableSlots(input)),
  {
    name: "check_stylist_availability",
    description:
      "Check free slots for a service respecting its duration and optional preferred stylist (e.g., Giulia).",
    schema: z.object({
      serviceId: z.enum(["color_blowdry", "cut_dry", "facial_glow"]),
      date: z.string().describe("YYYY-MM-DD"),
      preferredStylist: z.string().optional(),
    }),
  }
);

export const bookAppointmentTool = tool(
  async (input) => JSON.stringify(salonStore.createBooking(input)),
  {
    name: "book_salon_appointment",
    description:
      "Book an appointment into the stylist's schedule after checking duration and patch-test eligibility, and queue a WhatsApp confirmation.",
    schema: z.object({
      clientName: z.string().min(1),
      clientPhone: z.string().min(6),
      serviceId: z.enum(["color_blowdry", "cut_dry", "facial_glow"]),
      stylist: z.string().min(1),
      date: z.string(),
      startTime: z.string().describe("HH:MM"),
      hadRecentPatchTest: z
        .boolean()
        .describe(
          "True if client had colour within the last 6 months or service does not require a patch test."
        ),
    }),
  }
);

export const manageBookingTool = tool(
  async (input) => JSON.stringify(salonStore.rescheduleOrCancel(input)),
  {
    name: "reschedule_or_cancel_booking",
    description:
      "Reschedule or cancel an existing booking, freeing the previous slot and sending a WhatsApp update.",
    schema: z.object({
      bookingId: z.string(),
      action: z.enum(["reschedule", "cancel"]),
      newDate: z.string().optional(),
      newStartTime: z.string().optional(),
    }),
  }
);

export const scheduleWhatsAppReminderTool = tool(
  async ({ to, appointmentSummary }) =>
    JSON.stringify(
      salonStore.sendWhatsApp({
        to,
        kind: "reminder_24h",
        body: `Reminder (24h before): ${appointmentSummary}. Reply to reschedule at least 24h in advance.`,
      })
    ),
  {
    name: "send_whatsapp_reminder",
    description: "Queue a 24-hour WhatsApp appointment reminder.",
    schema: z.object({
      to: z.string(),
      appointmentSummary: z.string(),
    }),
  }
);

export const handoffToOwnerTool = tool(
  async (input) => JSON.stringify(salonStore.createOwnerCallback(input)),
  {
    name: "handoff_special_request_to_owner",
    description:
      "Escalate bridal, wedding, event packages, new treatments, or owner requests into a callback queue instead of self-booking.",
    schema: z.object({
      clientName: z.string(),
      clientPhone: z.string(),
      category: z.enum([
        "bridal",
        "wedding",
        "event",
        "new_treatment",
        "owner_request",
      ]),
      notes: z.string(),
    }),
  }
);

export const salonTools = [
  getSalonInfoTool,
  checkAvailabilityTool,
  bookAppointmentTool,
  manageBookingTool,
  scheduleWhatsAppReminderTool,
  handoffToOwnerTool,
];
