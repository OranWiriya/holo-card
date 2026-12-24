import { Fragment, useEffect, useRef, useState } from "react";

export type SettingsSelectOption = {
  value: string;
  label: string;
  preview: string;
  group?: string;
};

export function SettingsSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: SettingsSelectOption[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuMaxHeight, setMenuMaxHeight] = useState(240);
  const [openUp, setOpenUp] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  // True only for keyboard navigation or initial open, so mouse hover never
  // fights wheel scrolling by yanking the list back to the hovered option.
  const revealActiveRef = useRef(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const selected = options[selectedIndex];

  useEffect(() => {
    if (!open) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setClosing(true);
      }
    };
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () =>
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [open]);

  // Cap the menu height to the visible region of the nearest scroll container
  // (the options panel on desktop) or the viewport, and flip it above the
  // trigger when there is more room there than below.
  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const scroller = trigger.closest<HTMLElement>(".opts-body");
    const bound = scroller?.getBoundingClientRect();
    const visibleTop = bound ? Math.max(bound.top, 0) : 0;
    const visibleBottom = bound
      ? Math.min(bound.bottom, window.innerHeight)
      : window.innerHeight;
    const below = visibleBottom - rect.bottom - 12;
    const above = rect.top - visibleTop - 12;
    const up = below < 240 && above > below;
    setOpenUp(up);
    setMenuMaxHeight(Math.max(140, Math.min(240, up ? above : below)));
  }, [open]);

  // Reveal the active option for keyboard navigation and on open only.
  useEffect(() => {
    if (!open || !revealActiveRef.current) return;
    const active = rootRef.current?.querySelector<HTMLElement>(
      `#${id}-option-${activeIndex}`,
    );
    active?.scrollIntoView({ block: "nearest" });
    revealActiveRef.current = false;
  }, [open, activeIndex, id]);

  function closeMenu() {
    if (!open || closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setOpen(false);
      setClosing(false);
    } else {
      setClosing(true);
    }
  }

  function chooseOption(index: number) {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    closeMenu();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selectedIndex);
        revealActiveRef.current = true;
        setOpen(true);
        setClosing(false);
        return;
      }

      const direction = event.key === "ArrowDown" ? 1 : -1;
      revealActiveRef.current = true;
      setActiveIndex((index) =>
        (index + direction + options.length) % options.length,
      );
      return;
    }

    if (event.key === "Home" || event.key === "End") {
      if (!open) return;
      event.preventDefault();
      revealActiveRef.current = true;
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) {
        chooseOption(activeIndex);
      } else {
        setActiveIndex(selectedIndex);
        revealActiveRef.current = true;
        setClosing(false);
        setOpen(true);
      }
    }
  }

  function handleMenuAnimationEnd() {
    if (!closing) return;
    setOpen(false);
    setClosing(false);
  }

  return (
    <div className="settings-select" ref={rootRef}>
      <span className="opt-label" id={`${id}-label`}>
        {label}
      </span>
      <div className="settings-select-control">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          className="settings-select-trigger"
          role="combobox"
          aria-autocomplete="none"
          aria-labelledby={`${id}-label ${id}-value`}
          aria-haspopup="listbox"
          aria-expanded={open && !closing}
          aria-controls={`${id}-listbox`}
          aria-activedescendant={
            open ? `${id}-option-${activeIndex}` : undefined
          }
          onClick={() => {
            if (open) closeMenu();
            else {
              setActiveIndex(selectedIndex);
              revealActiveRef.current = true;
              setClosing(false);
              setOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          onBlur={closeMenu}
        >
          <span
            className="settings-select-preview"
            style={{ background: selected?.preview }}
            aria-hidden="true"
          />
          <span className="settings-select-value" id={`${id}-value`}>
            {selected?.label}
          </span>
          <span
            className={`settings-select-chevron${open && !closing ? " is-open" : ""}`}
            aria-hidden="true"
          />
        </button>
        {open && (
          <div
            id={`${id}-listbox`}
            className={`settings-select-menu${closing ? " is-closing" : ""}${openUp ? " settings-select-menu--up" : ""}`}
            style={{ maxHeight: menuMaxHeight }}
            role="listbox"
            aria-labelledby={`${id}-label`}
            onAnimationEnd={handleMenuAnimationEnd}
          >
            {options.map((option, index) => {
              const showGroup =
                option.group && option.group !== options[index - 1]?.group;
              return (
                <Fragment key={option.value}>
                  {showGroup && (
                    <div className="settings-select-group" aria-hidden="true">
                      {option.group}
                    </div>
                  )}
                  <div
                    id={`${id}-option-${index}`}
                    className="settings-select-option"
                    role="option"
                    aria-selected={option.value === value}
                    data-active={index === activeIndex}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => chooseOption(index)}
                  >
                    <span
                      className="settings-select-preview"
                      style={{ background: option.preview }}
                      aria-hidden="true"
                    />
                    <span>{option.label}</span>
                  </div>
                </Fragment>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
