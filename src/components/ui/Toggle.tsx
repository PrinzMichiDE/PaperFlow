import { Switch } from '@fluentui/react-components';
import { Field } from '@fluentui/react-components';
import { cn } from '../../lib/utils';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}

export default function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: ToggleProps) {
  return (
    <Field
      label={label ? { children: label } : undefined}
      hint={description}
      className={cn(
        "flex items-center justify-between gap-4",
        disabled && "opacity-50 cursor-not-allowed"
      )}
    >
      <Switch
        checked={checked}
        onChange={(_, data) => onChange(data.checked)}
        disabled={disabled}
        data-fluent-component="true"
      />
    </Field>
  );
}
