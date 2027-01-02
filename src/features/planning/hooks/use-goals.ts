import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ContributionInput, GoalInput } from "@/shared/contracts";
import { addContribution, archiveGoal, createGoal, listGoals, updateGoal } from "../services/goals";

const KEY = ["financial-goals"];

export function useGoals() {
  return useQuery({ queryKey: KEY, queryFn: listGoals });
}

export function useGoalMutations() {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: KEY });
  return {
    create: useMutation({ mutationFn: (i: GoalInput) => createGoal(i), onSuccess: done }),
    update: useMutation({
      mutationFn: (p: { id: string; input: GoalInput }) => updateGoal(p.id, p.input),
      onSuccess: done,
    }),
    contribute: useMutation({ mutationFn: (i: ContributionInput) => addContribution(i), onSuccess: done }),
    archive: useMutation({ mutationFn: (id: string) => archiveGoal(id), onSuccess: done }),
  };
}
