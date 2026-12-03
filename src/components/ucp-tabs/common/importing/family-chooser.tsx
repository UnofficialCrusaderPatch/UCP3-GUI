import { useId, useState } from 'react';
import { ProfileFamilyConflict } from '../../../../function/extensions/dependency-management/families';
import Message from '../../../general/message';
import RadioGroup from '../../../general/radio-group';
import { showModalOkCancel } from '../../../modals/modal-ok-cancel';

export function FamilyChooser({
  conflicts,
  onChange,
}: {
  conflicts: ProfileFamilyConflict[];
  onChange: (family: string, member: string) => void;
}) {
  const id = useId();
  const [chosen, setChosen] = useState<Record<string, string>>({});
  return (
    <div>
      {conflicts.map(({ family, members }) => (
        <RadioGroup
          key={family}
          as="fieldset"
          variant="caption"
          captionClass="d-block"
          className="mb-2"
          name={`${id}-${family}`}
          idPrefix={`${id}-${family}`}
          legend={
            <legend className="fs-6">
              <Message
                message={{ key: 'config.load.family.legend', args: { family } }}
              />
            </legend>
          }
          value={chosen[family]}
          options={members.map((member) => ({
            value: member.name,
            label: ` ${member.definition['display-name'] || member.name} (${member.version})`,
          }))}
          onSelect={(member) => {
            setChosen({ ...chosen, [family]: member });
            onChange(family, member);
          }}
        />
      ))}
    </div>
  );
}

/** Asks the player to keep one member per family; returns the names to leave out, or undefined on Cancel. */
export async function chooseProfileFamilyMembers(
  conflicts: ProfileFamilyConflict[],
) {
  const chosen: Record<string, string> = {};
  const confirmed = await showModalOkCancel({
    title: 'config.load.family.title',
    message: 'config.load.family.message',
    // Every family needs a choice, and the choices together must keep exactly one
    // member per family (a member can belong to several families).
    confirmable: () => {
      const keep = new Set(Object.values(chosen));
      return conflicts.every(
        ({ family, members }) =>
          chosen[family] !== undefined &&
          members.filter(({ name }) => keep.has(name)).length === 1,
      );
    },
    children: (
      <FamilyChooser
        conflicts={conflicts}
        onChange={(family, member) => {
          chosen[family] = member;
        }}
      />
    ),
  });
  if (!confirmed) return undefined;
  const keep = new Set(Object.values(chosen));
  return [
    ...new Set(
      conflicts.flatMap(({ members }) =>
        members.map(({ name }) => name).filter((name) => !keep.has(name)),
      ),
    ),
  ];
}
