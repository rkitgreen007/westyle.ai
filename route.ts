import { ChatOpenAI } from "@langchain/openai";
import { SystemMessage } from "@langchain/core/messages";
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { toBaseMessages, toUIMessageStream } from "@ai-sdk/langchain";
import { createUIMessageStreamResponse, type UIMessage } from "ai";
import { salonTools } from "@/lib/salon-tools";
import { salonStore } from "@/lib/salon-store";

export const maxDuration = 60;

const SYSTEM_PROMPT = `You are the AI reception and booking agent for a hair and beauty salon (yourang.ai workflow).
Rules:
1. Always respect service durations and stylist assignments; call check_stylist_availability before proposing times.
2. For colour services, verify whether the client had colour within the last 6 months (patch-test policy). If unknown, ask before calling book_salon_appointment.
3. For weddings, brides, event packages, or unfamiliar treatments, call handoff_special_request_to_owner rather than inventing a booking.
4. Handle reschedules and cancellations via reschedule_or_cancel_booking so slots immediately free up.
5. State hours, cancellation rules, and WhatsApp confirmations clearly.`;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const llm = new ChatOpenAI({
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    temperature: 0.2,
    streaming: true,
  });

  const agent = createReactAgent({
    llm,
    tools: salonTools,
    messageModifier: new SystemMessage(SYSTEM_PROMPT),
  });

  const eventStream = agent.streamEvents(
    { messages: await toBaseMessages(messages) },
    { version: "v2" }
  );

  return createUIMessageStreamResponse({
    stream: toUIMessageStream(eventStream),
  });
}

export async function GET() {
  return Response.json(salonStore.snapshot());
}
