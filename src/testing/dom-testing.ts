/** Small DOM helpers for component specs. */
export function query<T extends Element = HTMLElement>(host: ParentNode, selector: string): T {
  const element = host.querySelector<T>(selector);
  if (!element) {
    throw new Error(`No element matches "${selector}"`);
  }
  return element;
}

export function typeInto(host: ParentNode, selector: string, value: string): void {
  const field = query<HTMLInputElement | HTMLTextAreaElement>(host, selector);
  field.value = value;
  field.dispatchEvent(new Event('input'));
  field.dispatchEvent(new Event('blur'));
}

export function chooseOption(host: ParentNode, selector: string, value: string): void {
  const select = query<HTMLSelectElement>(host, selector);
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

export function submitForm(host: ParentNode, selector = 'form'): void {
  query<HTMLFormElement>(host, selector).dispatchEvent(new Event('submit', { cancelable: true }));
}

export function click(host: ParentNode, selector: string): void {
  query<HTMLElement>(host, selector).click();
}

/** Visible text with collapsed whitespace, convenient for `toContain` checks. */
export function textOf(host: Element): string {
  return (host.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Selects the option whose visible text is `label` (works with [ngValue] bindings). */
export function chooseOptionByLabel(host: ParentNode, selector: string, label: string): void {
  const select = query<HTMLSelectElement>(host, selector);
  const option = Array.from(select.options).find((candidate) => candidate.textContent?.trim() === label);
  if (!option) {
    throw new Error(`No option labelled "${label}" in "${selector}"`);
  }
  select.value = option.value;
  select.dispatchEvent(new Event('change'));
}
