import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, screen, userEvent, within } from 'storybook/test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DiscoveryFilterButton, DiscoverySearch } from './discovery-toolbar';
import { EMPTY_DISCOVERY_FILTER } from '../../../../function/content/discovery/search';
import { checkboxMarkup } from '../../../../testing/stories';

const meta = {
  title: 'Radio/Discovery tag filter',
  component: DiscoveryFilterButton,
  args: {
    filter: EMPTY_DISCOVERY_FILTER,
    onChange: fn(),
    tags: [{ value: 'ai', label: 'AI' }],
    excludeModules: false,
    onExcludeModules: fn(),
  },
} satisfies Meta<typeof DiscoveryFilterButton>;

export default meta;
type Story = StoryObj<typeof meta>;

async function openModeGroup(canvasElement: HTMLElement) {
  await userEvent.click(
    await within(canvasElement).findByRole('button', { name: /./ }),
  );
  return screen.findByRole('radiogroup');
}

export const Any: Story = {
  args: { filter: { ...EMPTY_DISCOVERY_FILTER, tags: ['ai'] } },
  play: async ({ args, canvasElement }) => {
    const group = within(await openModeGroup(canvasElement));
    const [any, all] = group.getAllByRole('radio') as HTMLInputElement[];
    await expect(group.getByRole('radio', { name: 'OR' })).toBe(any);
    await expect(any.checked).toBe(true);
    const { id } = screen.getByRole('dialog');
    await expect([any.name, all.name]).toEqual([`${id}-mode`, `${id}-mode`]);
    await expect([any.id, all.id]).toEqual([`${id}-any`, `${id}-all`]);
    await userEvent.click(all);
    await expect(args.onChange).toHaveBeenCalledOnce();
    await expect(args.onChange).toHaveBeenCalledWith({
      ...args.filter,
      match: 'all',
    });
  },
};

export const All: Story = {
  args: { filter: { ...EMPTY_DISCOVERY_FILTER, tags: ['ai'], match: 'all' } },
  play: async ({ args, canvasElement }) => {
    const group = within(await openModeGroup(canvasElement));
    await expect(group.getByRole('radio', { name: 'AND' })).toBeChecked();
    await userEvent.click(group.getByRole('radio', { name: 'OR' }));
    await expect(args.onChange).toHaveBeenCalledOnce();
    await expect(args.onChange).toHaveBeenCalledWith({
      ...args.filter,
      match: 'any',
    });
  },
};

export const PersianRTL: Story = {
  globals: { language: 'fa', direction: 'rtl' },
  play: async ({ canvasElement }) => {
    const group = await openModeGroup(canvasElement);
    await expect(group).toHaveAccessibleName('فیلتر برچسب');
    await expect(group.closest('[role=dialog]')).toHaveAttribute('dir', 'rtl');
    await expect(
      within(group)
        .getAllByRole('radio')
        .map((radio) => radio.parentElement!.textContent),
    ).toEqual(['یا', 'و']);
  },
};

export const Checkboxes: Story = {
  args: {
    filter: { ...EMPTY_DISCOVERY_FILTER, tags: ['ai'] },
    tags: [
      { value: 'ai', label: 'AI' },
      { value: 'map', label: 'Map' },
    ],
  },
  play: async ({ args, canvasElement }) => {
    await openModeGroup(canvasElement);
    const { id } = screen.getByRole('dialog');
    const popup = within(screen.getByRole('dialog'));
    await expect(checkboxMarkup(popup.getByLabelText('Map'))).toBe(
      `label.discovery-sword[for] > input#${id}-tag-map + span`,
    );
    await expect(checkboxMarkup(popup.getByLabelText('Exclude modules'))).toBe(
      `label.discovery-sword[for] > input#${id}-modules + span`,
    );
    await expect(popup.getByLabelText('AI')).toBeChecked();
    await userEvent.click(popup.getByLabelText('Map'));
    await expect(args.onChange).toHaveBeenLastCalledWith({
      ...args.filter,
      tags: ['ai', 'map'],
    });
    await userEvent.click(popup.getByLabelText('AI'));
    await expect(args.onChange).toHaveBeenLastCalledWith({
      ...args.filter,
      tags: [],
    });
    await userEvent.click(popup.getByLabelText('Exclude modules'));
    await expect(args.onExcludeModules).toHaveBeenCalledWith(true);
  },
};

export const WholeWords: Story = {
  render: ({ filter, onChange }) => (
    <QueryClientProvider client={new QueryClient()}>
      <DiscoverySearch
        filter={filter}
        onChange={onChange}
        pending={0}
        incomplete={0}
      />
    </QueryClientProvider>
  ),
  play: async ({ args, canvasElement }) => {
    const box = await within(canvasElement).findByRole('checkbox', {
      name: 'Whole words',
    });
    const search = within(canvasElement).getByRole('searchbox');
    await expect(checkboxMarkup(box)).toBe(
      `label.discovery-sword.discovery-option[for] > input#${search.id.replace(/-search$/, '-words')} + span`,
    );
    await expect(box.parentElement).toHaveAttribute(
      'title',
      'Match whole words only; ignore partial words and typing mistakes',
    );
    await expect(box).not.toBeChecked();
    await userEvent.click(box);
    await expect(args.onChange).toHaveBeenCalledOnce();
    await expect(args.onChange).toHaveBeenCalledWith({
      ...args.filter,
      wholeWords: true,
    });
  },
};
