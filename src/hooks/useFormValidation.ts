import { useState, useCallback, useMemo } from 'react';
import { z } from 'zod';
import { validateField } from '../lib/validation';

interface FieldState {
  value: string;
  error?: string;
  touched: boolean;
  valid: boolean;
}

type FormState<T extends Record<string, z.ZodSchema>> = {
  [K in keyof T]: FieldState;
};

interface UseFormValidationOptions<T extends Record<string, z.ZodSchema>> {
  schemas: T;
  initialValues?: Partial<{ [K in keyof T]: string }>;
  onSubmit?: (values: { [K in keyof T]: string }) => void;
}

/**
 * Hook for form validation with real-time feedback
 */
export function useFormValidation<T extends Record<string, z.ZodSchema>>({
  schemas,
  initialValues = {},
  onSubmit,
}: UseFormValidationOptions<T>) {
  // Initialize form state
  const [formState, setFormState] = useState<FormState<T>>(() => {
    const initial = {} as FormState<T>;
    for (const key of Object.keys(schemas)) {
      initial[key as keyof T] = {
        value: initialValues[key as keyof T] || '',
        touched: false,
        valid: true,
      };
    }
    return initial;
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate a single field
  const validateSingleField = useCallback(
    (name: keyof T, value: string): { valid: boolean; message?: string } => {
      const schema = schemas[name];
      if (!schema) return { valid: true };
      return validateField(schema, value);
    },
    [schemas]
  );

  // Handle field change
  const handleChange = useCallback(
    (name: keyof T, value: string) => {
      const validation = validateSingleField(name, value);

      setFormState((prev) => ({
        ...prev,
        [name]: {
          value,
          touched: true,
          valid: validation.valid,
          error: validation.valid ? undefined : validation.message,
        },
      }));
    },
    [validateSingleField]
  );

  // Handle field blur (mark as touched)
  const handleBlur = useCallback(
    (name: keyof T) => {
      setFormState((prev) => {
        const field = prev[name];
        const validation = validateSingleField(name, field.value);

        return {
          ...prev,
          [name]: {
            ...field,
            touched: true,
            valid: validation.valid,
            error: validation.valid ? undefined : validation.message,
          },
        };
      });
    },
    [validateSingleField]
  );

  // Get field props for easy binding
  const getFieldProps = useCallback(
    (name: keyof T) => {
      const field = formState[name];
      return {
        value: field.value,
        error: field.touched && field.error ? field.error : undefined,
        isValid: field.touched && field.valid,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
          handleChange(name, e.target.value),
        onBlur: () => handleBlur(name),
      };
    },
    [formState, handleChange, handleBlur]
  );

  // Check if form is valid
  const isValid = useMemo(() => {
    return Object.values(formState).every((field) => field.valid);
  }, [formState]);

  // Get all values
  const values = useMemo(() => {
    const result = {} as { [K in keyof T]: string };
    for (const key of Object.keys(formState)) {
      result[key as keyof T] = formState[key as keyof T].value;
    }
    return result;
  }, [formState]);

  // Get all errors
  const errors = useMemo(() => {
    const result = {} as { [K in keyof T]?: string };
    for (const key of Object.keys(formState)) {
      const field = formState[key as keyof T];
      if (field.touched && field.error) {
        result[key as keyof T] = field.error;
      }
    }
    return result;
  }, [formState]);

  // Handle form submission
  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();

      // Mark all fields as touched
      setFormState((prev) => {
        const updated = { ...prev };
        for (const key of Object.keys(updated)) {
          const field = updated[key as keyof T];
          const validation = validateSingleField(key as keyof T, field.value);
          updated[key as keyof T] = {
            ...field,
            touched: true,
            valid: validation.valid,
            error: validation.valid ? undefined : validation.message,
          };
        }
        return updated;
      });

      // Check validity after marking all as touched
      if (!isValid) return;

      setIsSubmitting(true);
      try {
        await onSubmit?.(values);
      } finally {
        setIsSubmitting(false);
      }
    },
    [isValid, onSubmit, values, validateSingleField]
  );

  // Reset form
  const reset = useCallback(() => {
    setFormState(() => {
      const initial = {} as FormState<T>;
      for (const key of Object.keys(schemas)) {
        initial[key as keyof T] = {
          value: initialValues[key as keyof T] || '',
          touched: false,
          valid: true,
        };
      }
      return initial;
    });
  }, [schemas, initialValues]);

  // Set a specific field value
  const setFieldValue = useCallback(
    (name: keyof T, value: string) => {
      handleChange(name, value);
    },
    [handleChange]
  );

  return {
    formState,
    values,
    errors,
    isValid,
    isSubmitting,
    getFieldProps,
    handleChange,
    handleBlur,
    handleSubmit,
    reset,
    setFieldValue,
  };
}


