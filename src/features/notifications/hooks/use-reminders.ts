import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Reminder, ReminderInput } from "@/shared/contracts";
import {
  createReminder,
  deleteReminder,
  listReminders,
  markReminderRead,
  snoozeReminder,
  updateReminder,
} from "../services/reminders";

export const REMINDERS_KEY = ["reminders"];

export function useReminders() {
  return useQuery({ queryKey: REMINDERS_KEY, queryFn: listReminders });
}

export function useReminderMutations() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: REMINDERS_KEY });
  return {
    create: useMutation({ mutationFn: (i: ReminderInput) => createReminder(i), onSuccess: done }),
    update: useMutation({
      mutationFn: (p: { id: string; input: ReminderInput }) => updateReminder(p.id, p.input),
      onSuccess: done,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteReminder(id), onSuccess: done }),
    read: useMutation({ mutationFn: (r: Reminder) => markReminderRead(r), onSuccess: done }),
    snooze: useMutation({ mutationFn: (id: string) => snoozeReminder(id), onSuccess: done }),
  };
}
