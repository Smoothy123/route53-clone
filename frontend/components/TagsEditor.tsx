"use client";

import AttributeEditor from "@cloudscape-design/components/attribute-editor";
import Input from "@cloudscape-design/components/input";
import type { Tag } from "@/lib/types";

const MAX_TAGS = 50;

export default function TagsEditor({ tags, onChange }: { tags: Tag[]; onChange: (t: Tag[]) => void }) {
  const keys = tags.map((t) => t.key.trim());
  return (
    <AttributeEditor
      items={tags}
      addButtonText="Add tag"
      removeButtonText="Remove"
      empty="No tags associated with the resource."
      onAddButtonClick={() => onChange([...tags, { key: "", value: "" }])}
      onRemoveButtonClick={({ detail }) => onChange(tags.filter((_, i) => i !== detail.itemIndex))}
      disableAddButton={tags.length >= MAX_TAGS}
      additionalInfo={`You can add up to ${MAX_TAGS - tags.length} more tags.`}
      definition={[
        {
          label: "Key",
          control: (item, i) => (
            <Input
              value={item.key}
              placeholder="Enter key"
              onChange={(e) => onChange(tags.map((t, j) => (j === i ? { ...t, key: e.detail.value } : t)))}
            />
          ),
          errorText: (item, i) =>
            !item.key.trim()
              ? "Tag key is required."
              : keys.indexOf(item.key.trim()) !== i
                ? "Tag keys must be unique."
                : item.key.length > 128
                  ? "Tag key can't exceed 128 characters."
                  : undefined,
        },
        {
          label: "Value - optional",
          control: (item, i) => (
            <Input
              value={item.value}
              placeholder="Enter value"
              onChange={(e) => onChange(tags.map((t, j) => (j === i ? { ...t, value: e.detail.value } : t)))}
            />
          ),
        },
      ]}
    />
  );
}

export const tagsValid = (tags: Tag[]) => {
  const keys = tags.map((t) => t.key.trim());
  return keys.every((k, i) => k && k.length <= 128 && keys.indexOf(k) === i);
};
