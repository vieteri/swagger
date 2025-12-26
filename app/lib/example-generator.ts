import { OpenAPISpec, Schema, Reference, isReference } from '@/app/types/openapi';
import { resolveSchema } from './resolver';

/**
 * Generate example value from schema
 */
export function generateExample(
  schema: Schema | Reference | undefined,
  spec: OpenAPISpec,
  visited: Set<string> = new Set()
): any {
  if (!schema) {
    return null;
  }

  // Resolve references
  let resolved: Schema | null = null;

  if (isReference(schema)) {
    // Prevent circular references
    if (visited.has(schema.$ref)) {
      return `[Circular: ${schema.$ref}]`;
    }
    visited.add(schema.$ref);
    resolved = resolveSchema(schema, spec, new Set(visited));
  } else {
    resolved = schema;
  }

  if (!resolved) {
    return null;
  }

  // If schema has an example, use it
  if (resolved.example !== undefined) {
    return resolved.example;
  }

  // If schema has a default, use it
  if (resolved.default !== undefined) {
    return resolved.default;
  }

  // If schema has enum, use first value
  if (resolved.enum && resolved.enum.length > 0) {
    return resolved.enum[0];
  }

  // Generate based on type
  switch (resolved.type) {
    case 'string':
      return generateStringExample(resolved);

    case 'number':
    case 'integer':
      return generateNumberExample(resolved);

    case 'boolean':
      return true;

    case 'array':
      return generateArrayExample(resolved, spec, visited);

    case 'object':
      return generateObjectExample(resolved, spec, visited);

    default:
      // Handle allOf, oneOf, anyOf
      if (resolved.allOf) {
        return mergeAllOf(resolved.allOf, spec, visited);
      }

      if (resolved.oneOf && resolved.oneOf.length > 0) {
        return generateExample(resolved.oneOf[0], spec, visited);
      }

      if (resolved.anyOf && resolved.anyOf.length > 0) {
        return generateExample(resolved.anyOf[0], spec, visited);
      }

      // If no type specified but has properties, treat as object
      if (resolved.properties) {
        return generateObjectExample(resolved, spec, visited);
      }

      return null;
  }
}

function generateStringExample(schema: Schema): string {
  if (schema.format) {
    switch (schema.format) {
      case 'date':
        return '2024-01-01';
      case 'date-time':
        return '2024-01-01T00:00:00Z';
      case 'email':
        return 'user@example.com';
      case 'uri':
      case 'url':
        return 'https://example.com';
      case 'uuid':
        return '123e4567-e89b-12d3-a456-426614174000';
      case 'ipv4':
        return '192.168.1.1';
      case 'ipv6':
        return '2001:0db8:85a3:0000:0000:8a2e:0370:7334';
      case 'hostname':
        return 'example.com';
      case 'byte':
        return 'U3dhZ2dlciByb2Nrcw==';
      case 'binary':
        return '01010101';
      case 'password':
        return '********';
      default:
        return 'string';
    }
  }

  if (schema.pattern) {
    return `matches(${schema.pattern})`;
  }

  return 'string';
}

function generateNumberExample(schema: Schema): number {
  if (schema.minimum !== undefined) {
    return schema.minimum;
  }

  if (schema.maximum !== undefined) {
    return schema.maximum;
  }

  return schema.type === 'integer' ? 0 : 0.0;
}

function generateArrayExample(
  schema: Schema,
  spec: OpenAPISpec,
  visited: Set<string>
): any[] {
  if (!schema.items) {
    return [];
  }

  const itemExample = generateExample(schema.items, spec, new Set(visited));

  const minItems = schema.minItems || 1;
  const result = [];

  for (let i = 0; i < minItems; i++) {
    result.push(itemExample);
  }

  return result;
}

function generateObjectExample(
  schema: Schema,
  spec: OpenAPISpec,
  visited: Set<string>
): Record<string, any> {
  const result: Record<string, any> = {};

  if (!schema.properties) {
    return result;
  }

  // Generate examples for all properties
  for (const [propName, propSchema] of Object.entries(schema.properties)) {
    const example = generateExample(propSchema, spec, new Set(visited));
    if (example !== null) {
      result[propName] = example;
    }
  }

  return result;
}

function mergeAllOf(
  schemas: (Schema | Reference)[],
  spec: OpenAPISpec,
  visited: Set<string>
): any {
  const result: Record<string, any> = {};

  for (const schema of schemas) {
    const example = generateExample(schema, spec, new Set(visited));
    if (example && typeof example === 'object' && !Array.isArray(example)) {
      Object.assign(result, example);
    }
  }

  return result;
}
