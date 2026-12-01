"use client";

import Box from "@cloudscape-design/components/box";
import Modal from "@cloudscape-design/components/modal";
import Table from "@cloudscape-design/components/table";

export const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: "Option/Alt + S", action: "Focus the console search" },
  { keys: "?", action: "Show keyboard shortcuts" },
  { keys: "g then d", action: "Go to Dashboard" },
  { keys: "g then h", action: "Go to Hosted zones" },
  { keys: "c", action: "Create (hosted zone or record, on list pages)" },
  { keys: "r", action: "Refresh the current table" },
  { keys: "/", action: "Focus the table filter" },
  { keys: "Delete / Backspace", action: "Delete the selected item(s)" },
  { keys: "Esc", action: "Close dialogs and menus" },
];

export default function ShortcutsModal({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  return (
    <Modal visible={visible} onDismiss={onDismiss} header="Keyboard shortcuts" size="medium">
      <Table
        variant="embedded"
        items={SHORTCUTS}
        columnDefinitions={[
          { id: "keys", header: "Shortcut", cell: (s) => <Box variant="code">{s.keys}</Box> },
          { id: "action", header: "Action", cell: (s) => s.action },
        ]}
      />
    </Modal>
  );
}
