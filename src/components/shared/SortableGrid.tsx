import type { ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useStoredOrder } from "@/hooks/use-stored-order";
import { useTranslation } from "@/shared/i18n";
import { cn } from "@/shared/lib/utils";

function SortableItem({
  id,
  children,
  handleClassName,
}: {
  id: string;
  children: ReactNode;
  handleClassName?: string;
}) {
  const { t } = useTranslation();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("group/sort relative", isDragging && "z-20 opacity-90")}
    >
      {children}
      {/* Only the handle starts a drag, so links inside cards stay clickable and touch scrolling works. */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        aria-label={t("sort.drag")}
        className={cn(
          "absolute top-3 right-12 grid size-8 touch-none place-items-center rounded-lg text-muted-foreground outline-none transition-opacity hover:bg-muted focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/sort:opacity-100",
          isDragging ? "cursor-grabbing" : "cursor-grab",
          handleClassName,
        )}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>
    </div>
  );
}

/** A grid the user can reorder by dragging a handle or with the keyboard (Space, arrows). */
export function SortableGrid<T extends { id: string }>({
  items,
  storageKey,
  className,
  handleClassName,
  renderItem,
}: {
  items: T[];
  storageKey: string;
  className?: string;
  handleClassName?: string;
  renderItem: (item: T, index: number) => ReactNode;
}) {
  const { ordered, setOrder } = useStoredOrder(
    storageKey,
    items.map((i) => i.id),
  );
  const byId = new Map(items.map((i) => [i.id, i] as const));

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = ordered.indexOf(String(active.id));
    const to = ordered.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    setOrder(arrayMove(ordered, from, to));
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={ordered} strategy={rectSortingStrategy}>
        <div className={className}>
          {ordered.map((id, index) => {
            const item = byId.get(id);
            if (!item) return null;
            return (
              <SortableItem key={id} id={id} handleClassName={handleClassName}>
                {renderItem(item, index)}
              </SortableItem>
            );
          })}
        </div>
      </SortableContext>
    </DndContext>
  );
}
