import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type ComboboxGroup = { label: string; options: { value: string; label: string }[] };

type ComboboxProps = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  groups: ComboboxGroup[];
  placeholder: string;
  searchPlaceholder?: string;
  invalid?: boolean;
};

/**
 * Pilihan satu nilai yang bisa dicari (Popover + Command), untuk daftar panjang seperti kelompok.
 * Tampilan pemicunya sama dengan Select; ketik nama pilihan atau nama grupnya untuk menyaring.
 */
export function Combobox({
  id,
  value,
  onChange,
  groups,
  placeholder,
  searchPlaceholder = "Cari…",
  invalid,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = groups.flatMap((g) => g.options).find((o) => o.value === value);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid}
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 text-start text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 max-md:h-11 dark:bg-input/30 dark:hover:bg-input/50",
            !selected && "text-muted-foreground",
          )}
        >
          <span className="truncate">{selected?.label ?? placeholder}</span>
          <ChevronDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        {/* Cocokkan teks biasa pada nama dan grup, bukan pada id (uuid) yang menjadi nilai item. */}
        <Command
          filter={(_value, search, keywords) =>
            (keywords ?? []).join(" ").toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0
          }
        >
          <CommandInput placeholder={searchPlaceholder} className="max-md:text-base" />
          <CommandList>
            <CommandEmpty>Tidak ada hasil.</CommandEmpty>
            {groups
              .filter((g) => g.options.length > 0)
              .map((group) => (
                <CommandGroup key={group.label} heading={group.label}>
                  {group.options.map((option) => (
                    <CommandItem
                      key={option.value}
                      value={option.value}
                      keywords={[option.label, group.label]}
                      onSelect={() => {
                        onChange(option.value);
                        setOpen(false);
                      }}
                      className="max-md:min-h-11"
                    >
                      <span className="truncate">{option.label}</span>
                      <CheckIcon
                        className={cn(
                          "ms-auto size-4",
                          option.value === value ? "opacity-100" : "opacity-0",
                        )}
                        aria-hidden
                      />
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
