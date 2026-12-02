import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRouter } from "@tanstack/react-router";
import { useId } from "react";
import { reorderCategory } from "~/functions/reorderCategory";
import { pluck } from "~/lib/collections";
import {
  type BudgetCategory,
  CategoryItem,
  type CategoryViewMode,
} from "~/routes/_layout/budget/$month/categories/-components/CategoryItem/CategoryItem";

interface SortableCategoryItemProps {
  budgetCategory: BudgetCategory;
  viewMode: CategoryViewMode;
}

function SortableCategoryItem({ budgetCategory, viewMode }: SortableCategoryItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: budgetCategory.categoryId,
  });

  return (
    <CategoryItem
      budgetCategory={budgetCategory}
      viewMode={viewMode}
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      dragging={isDragging}
      handleProps={listeners}
      {...attributes}
    />
  );
}

export interface SortableCategoryListProps {
  month: string;
  categories: BudgetCategory[];
  onCategoriesChange: (categories: BudgetCategory[]) => void;
  viewMode: CategoryViewMode;
}

export function SortableCategoryList({
  month,
  categories,
  onCategoriesChange,
  viewMode,
}: SortableCategoryListProps) {
  const router = useRouter();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );
  const accessibilityId = useId();

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = categories.findIndex((category) => category.categoryId === active.id);
    const newIndex = categories.findIndex((category) => category.categoryId === over.id);
    onCategoriesChange(arrayMove(categories, oldIndex, newIndex));

    if (typeof active.id === "string" && typeof over.id === "string") {
      await reorderCategory({
        data: {
          month,
          categoryId: active.id,
          targetId: over.id,
          direction: newIndex < oldIndex ? "before" : "after",
        },
      });
      await router.invalidate();
    }
  };

  return (
    <DndContext
      id={accessibilityId}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={pluck(categories, "categoryId")}
        strategy={verticalListSortingStrategy}
      >
        {categories.map((budgetCategory) => (
          <SortableCategoryItem
            key={budgetCategory.id}
            budgetCategory={budgetCategory}
            viewMode={viewMode}
          />
        ))}
      </SortableContext>
    </DndContext>
  );
}
