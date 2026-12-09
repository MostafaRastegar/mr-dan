/**
 * Support-ticket input schemas, the boundary every Server Action parses.
 *
 * The use cases enforce the same bounds again; zod here exists so a bad field
 * becomes a Persian `fieldErrors` entry on the form instead of a generic error.
 */

import { z } from "zod";

import {
  SUPPORT_TICKET_CONTENT_MAX,
  SUPPORT_TICKET_TITLE_MAX,
  SUPPORT_TICKET_TITLE_MIN,
  TICKET_CATEGORY_LABEL_MAX,
} from "@/modules/advising/domain/models";
import { requiredText } from "./schemas";

const title = z
  .string()
  .trim()
  .min(
    SUPPORT_TICKET_TITLE_MIN,
    `عنوان تیکت باید حداقل ${SUPPORT_TICKET_TITLE_MIN} نویسه باشد`,
  )
  .max(
    SUPPORT_TICKET_TITLE_MAX,
    `عنوان تیکت نباید بیشتر از ${SUPPORT_TICKET_TITLE_MAX} نویسه باشد`,
  );

const content = z
  .string()
  .trim()
  .min(1, "متن پیام الزامی است")
  .max(
    SUPPORT_TICKET_CONTENT_MAX,
    `متن پیام نباید بیشتر از ${SUPPORT_TICKET_CONTENT_MAX} نویسه باشد`,
  );

const categoryId = z
  .string()
  .trim()
  .min(1, "موضوع پشتیبانی را انتخاب کنید");

export const createTicketSchema = z.object({ categoryId, title, content });

const sortOrder = z.coerce.number().int().min(0, "ترتیب باید عددی نامنفی باشد").optional();

export const ticketCategorySchema = z.object({
  label: requiredText(TICKET_CATEGORY_LABEL_MAX, "برچسب"),
  sortOrder,
});

export const ticketCategoryUpdateSchema = ticketCategorySchema.extend({
  id: z.string().min(1, "شناسه نامعتبر است"),
});

export const replyTicketSchema = z.object({
  id: z.string().min(1, "تیکت نامعتبر است"),
  content,
});

export const ticketTransitionSchema = z.object({
  id: z.string().min(1, "تیکت نامعتبر است"),
  to: z.enum(["in_review", "closed"]),
});

export const assignTicketSchema = z.object({
  id: z.string().min(1, "تیکت نامعتبر است"),
  /** Omitted means unassign. */
  counselorId: z.string().trim().min(1).optional(),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type ReplyTicketInput = z.infer<typeof replyTicketSchema>;
export type TicketTransitionInput = z.infer<typeof ticketTransitionSchema>;
export type AssignTicketInput = z.infer<typeof assignTicketSchema>;
