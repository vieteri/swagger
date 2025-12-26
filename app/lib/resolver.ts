import { OpenAPISpec, Schema, Reference, isReference } from '@/app/types/openapi';

/**
 * Resolve a $ref reference to its actual value
 * Supports local references like #/components/schemas/User
 */
export function resolveRef(ref: string, spec: OpenAPISpec): any {
  if (!ref.startsWith('#/')) {
    console.warn('Only local references are supported');
    return null;
  }

  // Remove the leading #/ and split by /
  const path = ref.substring(2).split('/');

  let current: any = spec;
  for (const segment of path) {
    if (!current || typeof current !== 'object') {
      return null;
    }
    current = current[segment];
  }

  return current;
}

/**
 * Resolve a schema that might be a reference or an actual schema
 */
export function resolveSchema(
  schema: Schema | Reference | undefined,
  spec: OpenAPISpec,
  visited: Set<string> = new Set()
): Schema | null {
  if (!schema) {
    return null;
  }

  // If it's a reference, resolve it
  if (isReference(schema)) {
    // Prevent circular references
    if (visited.has(schema.$ref)) {
      return {
        type: 'object',
        description: `Circular reference to ${schema.$ref}`,
      };
    }

    visited.add(schema.$ref);
    const resolved = resolveRef(schema.$ref, spec);

    if (!resolved) {
      return null;
    }

    // If the resolved value is also a reference, recurse
    if (isReference(resolved)) {
      return resolveSchema(resolved, spec, visited);
    }

    return resolved as Schema;
  }

  return schema;
}

/**
 * Deep resolve all references in a schema
 * This will recursively resolve all nested schemas
 */
export function deepResolveSchema(
  schema: Schema | Reference | undefined,
  spec: OpenAPISpec,
  visited: Set<string> = new Set()
): Schema | null {
  const resolved = resolveSchema(schema, spec, visited);

  if (!resolved) {
    return null;
  }

  // Make a copy to avoid mutating the original
  const result = { ...resolved };

  // Resolve properties
  if (result.properties) {
    result.properties = Object.entries(result.properties).reduce(
      (acc, [key, value]) => {
        acc[key] = deepResolveSchema(value, spec, new Set(visited)) || value;
        return acc;
      },
      {} as Record<string, Schema | Reference>
    );
  }

  // Resolve items for arrays
  if (result.items) {
    result.items = deepResolveSchema(result.items, spec, new Set(visited)) || result.items;
  }

  // Resolve allOf, oneOf, anyOf
  if (result.allOf) {
    result.allOf = result.allOf.map(
      (s) => deepResolveSchema(s, spec, new Set(visited)) || s
    );
  }

  if (result.oneOf) {
    result.oneOf = result.oneOf.map(
      (s) => deepResolveSchema(s, spec, new Set(visited)) || s
    );
  }

  if (result.anyOf) {
    result.anyOf = result.anyOf.map(
      (s) => deepResolveSchema(s, spec, new Set(visited)) || s
    );
  }

  // Resolve additionalProperties
  if (result.additionalProperties && typeof result.additionalProperties === 'object') {
    result.additionalProperties = deepResolveSchema(
      result.additionalProperties,
      spec,
      new Set(visited)
    ) || result.additionalProperties;
  }

  return result;
}

/**
 * Get a human-readable type description from a schema
 */
export function getSchemaType(schema: Schema | Reference | undefined, spec: OpenAPISpec): string {
  const resolved = resolveSchema(schema, spec);

  if (!resolved) {
    return 'unknown';
  }

  if (resolved.enum) {
    return 'enum';
  }

  if (resolved.type === 'array') {
    if (resolved.items) {
      const itemType = getSchemaType(resolved.items, spec);
      return `array<${itemType}>`;
    }
    return 'array';
  }

  if (resolved.allOf) {
    return 'allOf';
  }

  if (resolved.oneOf) {
    return 'oneOf';
  }

  if (resolved.anyOf) {
    return 'anyOf';
  }

  return resolved.type || 'object';
}
