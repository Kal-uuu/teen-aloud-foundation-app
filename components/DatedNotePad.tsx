// components/DatedNotePad.tsx
import { useSQLiteContext } from 'expo-sqlite';
import { Pencil } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { NoteSection, upsertDatedNote } from '../db/notesDb';
import { Tactile3DButton } from './Tactile3DButton';
import { Tactile3DCard } from './Tactile3DCard';

interface Props {
  sectionType: NoteSection;
  itemId: string;
  itemTitle: string;
  topicOrRef: string;
  entryDate: string;
  titleLabel?: string;
  onSaved?: () => void | Promise<void>;
}

export function DatedNotePad({
  sectionType,
  itemId,
  itemTitle,
  topicOrRef,
  entryDate,
  titleLabel = 'Quiet Time Notes',
  onSaved,
}: Props) {
  const db = useSQLiteContext();
  const [noteBody, setNoteBody] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    db.getFirstAsync<{ note_body: string }>(
      `SELECT note_body FROM quiet_time_notes WHERE section_type = ? AND item_id = ? AND entry_date = ?`,
      [sectionType, itemId, entryDate]
    ).then((row) => {
      if (active) setNoteBody(row?.note_body || '');
    });
    return () => {
      active = false;
    };
  }, [db, sectionType, itemId, entryDate]);

  const handleSave = async () => {
    if (!noteBody.trim()) return;
    await upsertDatedNote(db, {
      section_type: sectionType,
      item_id: itemId,
      item_title: itemTitle,
      topic_or_ref: topicOrRef,
      entry_date: entryDate,
      note_body: noteBody.trim(),
    });
    await onSaved?.();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Tactile3DCard className="mt-4 p-4">
      <View className="flex-row justify-between items-center mb-3">
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Pencil size={16} color="#0C85C7" />
            <Text className="text-base font-bold text-slate-900 dark:text-slate-50">
              {titleLabel}
            </Text>
          </View>
          <Text className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
            {entryDate} • Auto-dated
          </Text>
        </View>

        <Tactile3DButton
          title={saved ? 'Saved ✓' : 'Save'}
          onPress={handleSave}
          className="min-w-[82px]"
        />
      </View>

      <TextInput
        multiline
        value={noteBody}
        onChangeText={setNoteBody}
        placeholder="Today, I'm trusting God with my next step..."
        placeholderTextColor="#94A3B8"
        textAlignVertical="top"
        className="min-h-[88px] text-[15px] leading-6 text-slate-900 dark:text-slate-100 py-2 border-b border-slate-200 dark:border-slate-800"
      />

      <Text className="text-[11px] text-slate-400 dark:text-slate-500 mt-2.5">
        Just you, your thoughts, and God.
      </Text>
    </Tactile3DCard>
  );
}