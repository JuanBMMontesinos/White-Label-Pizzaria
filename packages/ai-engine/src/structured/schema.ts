import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

export interface GeminiSchemaObject {
  type?: string;
  format?: string;
  description?: string;
  nullable?: boolean;
  enum?: string[];
  properties?: Record<string, GeminiSchemaObject>;
  required?: string[];
  items?: GeminiSchemaObject;
  additionalProperties?: boolean;
  [key: string]: unknown;
}

export class StructuredOutputValidationError extends Error {
  public readonly rawText: string;
  public readonly zodIssues?: z.ZodIssue[];

  constructor(message: string, rawText: string, zodIssues?: z.ZodIssue[]) {
    super(message);
    this.name = 'StructuredOutputValidationError';
    this.rawText = rawText;
    this.zodIssues = zodIssues;
  }
}

/**
 * Recursively sanitizes and normalizes an OpenAPI 3 / JSON schema
 * to ensure strict adherence to Google Gemini's responseSchema specification.
 */
export function cleanSchemaForGemini(rawSchema: unknown): GeminiSchemaObject {
  if (!rawSchema || typeof rawSchema !== 'object') {
    return {};
  }

  const schema = { ...(rawSchema as Record<string, unknown>) };

  // Remove unsupported or non-standard top-level schema metadata
  delete schema['$schema'];
  delete schema['$id'];
  delete schema['definitions'];
  delete schema['$defs'];

  // Gemini's OpenAPI subset does NOT support exclusiveMinimum or exclusiveMaximum
  if ('exclusiveMinimum' in schema) {
    const exMin = schema['exclusiveMinimum'];
    if (typeof exMin === 'number' && schema['type'] === 'integer') {
      schema['minimum'] = exMin + 1;
    } else if (typeof exMin === 'number') {
      schema['minimum'] = exMin;
    }
    delete schema['exclusiveMinimum'];
  }
  if ('exclusiveMaximum' in schema) {
    const exMax = schema['exclusiveMaximum'];
    if (typeof exMax === 'number' && schema['type'] === 'integer') {
      schema['maximum'] = exMax - 1;
    } else if (typeof exMax === 'number') {
      schema['maximum'] = exMax;
    }
    delete schema['exclusiveMaximum'];
  }

  // Gemini works best with explicit additionalProperties: false on objects
  if (schema['type'] === 'object') {
    schema['additionalProperties'] = false;

    if (schema['properties'] && typeof schema['properties'] === 'object') {
      const cleanedProps: Record<string, GeminiSchemaObject> = {};
      const rawProps = schema['properties'] as Record<string, unknown>;

      for (const [key, value] of Object.entries(rawProps)) {
        Reflect.set(cleanedProps, key, cleanSchemaForGemini(value));
      }
      schema['properties'] = cleanedProps;
    }
  }

  // Handle array items recursively
  if (schema['type'] === 'array' && schema['items']) {
    schema['items'] = cleanSchemaForGemini(schema['items']);
  }

  return schema as GeminiSchemaObject;
}

/**
 * Converts any Zod schema into a Gemini-compatible strict OpenAPI 3.0 JSON Schema.
 * Guarantees that responseSchema forces the LLM to output exclusively typed JSON.
 */
export function zodToGeminiSchema<T extends z.ZodTypeAny>(schema: T): GeminiSchemaObject {
  const jsonSchema = zodToJsonSchema(schema, {
    target: 'openApi3',
    $refStrategy: 'none',
  });

  return cleanSchemaForGemini(jsonSchema);
}

/**
 * Robustly parses and validates raw text output from Gemini against a Zod schema.
 * Handles markdown code fences (```json ... ```) and whitespace safely.
 */
export function parseAndValidateStructuredOutput<
  T,
  TDef extends z.ZodTypeDef = z.ZodTypeDef,
  TInput = unknown,
>(rawText: string, schema: z.ZodType<T, TDef, TInput>): T {
  if (!rawText || typeof rawText !== 'string') {
    throw new StructuredOutputValidationError(
      'Gemini returned an empty or invalid response string',
      String(rawText ?? ''),
    );
  }

  let cleaned = rawText.trim();

  // Strip markdown code fences if Gemini returned ```json\n...\n```
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/i, '');
    cleaned = cleaned.replace(/\n?```\s*$/i, '');
    cleaned = cleaned.trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new StructuredOutputValidationError(
      `Failed to parse model response as JSON: ${(err as Error).message}`,
      rawText,
    );
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    const errorDetails = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
      .join('; ');

    throw new StructuredOutputValidationError(
      `Model output violated the strict Zod schema: ${errorDetails}`,
      rawText,
      result.error.issues,
    );
  }

  return result.data;
}
