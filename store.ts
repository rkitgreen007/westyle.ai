export interface ServiceItem {
  id: string;
  name: string;
  durationMin: number;
  priceEur: number;
  requiresPatchTest: boolean;
  stylists: string[];
}

export interface Booking {
  id: string;
  clientName: string;
  clientPhone: string;
  stylist: string;
  serviceId: string;
  serviceName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  depositRequired: boolean;
  status: "confirmed" | "cancelled";
}

export interface WhatsAppMessage {
  id: string;
  to: string;
  kind: "confirmation" | "reminder_24h" | "reschedule" | "cancellation";
  body: string;
  sentAt: string;
}

export interface CallbackRequest {
  id: string;
  clientName: string;
  clientPhone: string;
  category: "bridal" | "wedding" | "event" | "new_treatment" | "owner_request";
  notes: string;
  createdAt: string;
}

const SERVICES: ServiceItem[] = [
  {
    id: "color_blowdry",
    name: "Colour & Blow-Dry",
    durationMin: 120,
    priceEur: 115,
    requiresPatchTest: true,
    stylists: ["Giulia", "Sofia"],
  },
  {
    id: "cut_dry",
    name: "Dry Cut & Finish",
    durationMin: 60,
    priceEur: 65,
    requiresPatchTest: false,
    stylists: ["Giulia", "Marco", "Sofia"],
  },
  {
    id: "facial_glow",
    name: "Signature Facial",
    durationMin: 75,
    priceEur: 95,
    requiresPatchTest: false,
    stylists: ["Sofia"],
  },
];

// Candidate slots per date/stylist for deterministic availability checks
const CANDIDATE_SLOTS: Record<string, Record<string, string[]>> = {
  "2026-12-29": {
    Giulia: ["09:30", "14:00", "16:30"],
    Marco: ["10:00", "13:00", "15:30"],
    Sofia: ["09:00", "11:30", "15:00"],
  },
  "2027-01-02": {
    Giulia: ["09:30", "11:30"],
    Marco: ["10:30", "14:30"],
    Sofia: ["10:00", "14:00"],
  },
};

const bookings: Booking[] = [
  {
    id: "bk_101",
    clientName: "Chiara Conti",
    clientPhone: "+393331112233",
    stylist: "Giulia",
    serviceId: "color_blowdry",
    serviceName: "Colour & Blow-Dry",
    date: "2026-12-29",
    startTime: "14:00",
    endTime: "16:00",
    depositRequired: true,
    status: "confirmed",
  },
];

const whatsappOutbox: WhatsAppMessage[] = [];
const callbacks: CallbackRequest[] = [];

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function toHHMM(mins: number): string {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, "0");
  const m = (mins % 60).toString().padStart(2, "0");
  return `${h}:${m}`;
}

export const salonStore = {
  hoursPolicy: {
    openingHours: "Tue–Sat 09:00–19:00 (Closed Sun–Mon)",
    cancellationPolicy:
      "Free rescheduling or cancellation up to 24 hours before the appointment. Deposits apply to long treatments (120+ min).",
    patchTestRule:
      "Colour services require a patch test if the client has not had colour here within the last 6 months.",
  },

  listServices(): ServiceItem[] {
    return SERVICES;
  },

  findAvailableSlots(params: {
    serviceId: string;
    date: string;
    preferredStylist?: string;
  }) {
    const service = SERVICES.find((s) => s.id === params.serviceId);
    if (!service) return { error: `Unknown service: ${params.serviceId}` };

    const dayMap = CANDIDATE_SLOTS[params.date];
    if (!dayMap) {
      return {
        service,
        date: params.date,
        slots: [],
        note: "No published slots for this date; try 2026-12-29 or 2027-01-02.",
      };
    }

    const stylistsToCheck = params.preferredStylist
      ? service.stylists.filter(
          (s) => s.toLowerCase() === params.preferredStylist!.toLowerCase()
        )
      : service.stylists;

    const slots: Array<{ stylist: string; startTime: string; endTime: string }> =
      [];

    for (const stylist of stylistsToCheck) {
      const candidates = dayMap[stylist] ?? [];
      for (const startTime of candidates) {
        const startMin = toMinutes(startTime);
        const endMin = startMin + service.durationMin;
        const clashes = bookings.some(
          (b) =>
            b.status === "confirmed" &&
            b.stylist === stylist &&
            b.date === params.date &&
            startMin < toMinutes(b.endTime) &&
            endMin > toMinutes(b.startTime)
        );
        if (!clashes) {
          slots.push({ stylist, startTime, endTime: toHHMM(endMin) });
        }
      }
    }

    return {
      service,
      date: params.date,
      preferredStylist: params.preferredStylist ?? "any",
      slots,
    };
  },

  createBooking(params: {
    clientName: string;
    clientPhone: string;
    serviceId: string;
    stylist: string;
    date: string;
    startTime: string;
    hadRecentPatchTest: boolean;
  }) {
    const service = SERVICES.find((s) => s.id === params.serviceId);
    if (!service) return { ok: false, error: "Invalid serviceId" };

    if (!service.stylists.includes(params.stylist)) {
      return {
        ok: false,
        error: `${params.stylist} does not perform ${service.name}. Allowed: ${service.stylists.join(", ")}`,
      };
    }

    if (service.requiresPatchTest && !params.hadRecentPatchTest) {
      return {
        ok: false,
        needsPatchTestCheck: true,
        error:
          "Confirm whether the client has had colour within the last 6 months (patch-test policy) before locking the slot.",
      };
    }

    const startMin = toMinutes(params.startTime);
    const endMin = startMin + service.durationMin;
    const endTime = toHHMM(endMin);

    const conflict = bookings.find(
      (b) =>
        b.status === "confirmed" &&
        b.stylist === params.stylist &&
        b.date === params.date &&
        startMin < toMinutes(b.endTime) &&
        endMin > toMinutes(b.startTime)
    );
    if (conflict) {
      return {
        ok: false,
        error: `Slot clashes with existing booking ${conflict.id} (${conflict.startTime}-${conflict.endTime}).`,
      };
    }

    const booking: Booking = {
      id: `bk_${Math.random().toString(36).slice(2, 7)}`,
      clientName: params.clientName,
      clientPhone: params.clientPhone,
      stylist: params.stylist,
      serviceId: service.id,
      serviceName: service.name,
      date: params.date,
      startTime: params.startTime,
      endTime,
      depositRequired: service.durationMin >= 120,
      status: "confirmed",
    };
    bookings.push(booking);

    const confirmation = this.sendWhatsApp({
      to: params.clientPhone,
      kind: "confirmation",
      body: `Confirmed: ${service.name} with ${params.stylist} on ${params.date} at ${params.startTime}–${endTime} (€${service.priceEur}). 24h free reschedule rule applies.`,
    });

    return { ok: true, booking, whatsappConfirmation: confirmation };
  },

  rescheduleOrCancel(params: {
    bookingId: string;
    action: "reschedule" | "cancel";
    newDate?: string;
    newStartTime?: string;
  }) {
    const booking = bookings.find((b) => b.id === params.bookingId);
    if (!booking) return { ok: false, error: "Booking not found" };

    if (params.action === "cancel") {
      booking.status = "cancelled";
      const msg = this.sendWhatsApp({
        to: booking.clientPhone,
        kind: "cancellation",
        body: `Cancelled ${booking.id} (${booking.serviceName} on ${booking.date} at ${booking.startTime}). The slot is now open.`,
      });
      return { ok: true, booking, whatsappNotification: msg };
    }

    if (!params.newDate || !params.newStartTime) {
      return { ok: false, error: "newDate and newStartTime required" };
    }

    const service = SERVICES.find((s) => s.id === booking.serviceId)!;
    const startMin = toMinutes(params.newStartTime);
    const endTime = toHHMM(startMin + service.durationMin);

    booking.date = params.newDate;
    booking.startTime = params.newStartTime;
    booking.endTime = endTime;
    booking.status = "confirmed";

    const msg = this.sendWhatsApp({
      to: booking.clientPhone,
      kind: "reschedule",
      body: `Moved ${booking.id} (${booking.serviceName} with ${booking.stylist}) to ${booking.date} at ${booking.startTime}–${booking.endTime}.`,
    });

    return { ok: true, booking, whatsappNotification: msg };
  },

  sendWhatsApp(params: {
    to: string;
    kind: WhatsAppMessage["kind"];
    body: string;
  }): WhatsAppMessage {
    const msg: WhatsAppMessage = {
      id: `wa_${Math.random().toString(36).slice(2, 7)}`,
      to: params.to,
      kind: params.kind,
      body: params.body,
      sentAt: new Date().toISOString(),
    };
    whatsappOutbox.push(msg);
    return msg;
  },

  createOwnerCallback(params: {
    clientName: string;
    clientPhone: string;
    category: CallbackRequest["category"];
    notes: string;
  }) {
    const cb: CallbackRequest = {
      id: `cb_${Math.random().toString(36).slice(2, 7)}`,
      ...params,
      createdAt: new Date().toISOString(),
    };
    callbacks.push(cb);
    return { ok: true, callback: cb };
  },

  snapshot() {
    return {
      services: SERVICES,
      bookings,
      whatsappOutbox,
      callbacks,
    };
  },
};
