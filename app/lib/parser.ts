import yaml from 'js-yaml';
import { OpenAPISpec } from '@/app/types/openapi';

export interface ParseResult {
  success: boolean;
  data?: OpenAPISpec;
  error?: string;
}

/**
 * Parse OpenAPI specification from JSON or YAML string
 */
export function parseOpenAPI(content: string): ParseResult {
  if (!content || content.trim() === '') {
    return {
      success: false,
      error: 'Content is empty',
    };
  }

  try {
    // Try parsing as JSON first
    const data = JSON.parse(content);
    return validateOpenAPI(data);
  } catch (jsonError) {
    // If JSON parsing fails, try YAML
    try {
      const data = yaml.load(content) as any;
      return validateOpenAPI(data);
    } catch (yamlError) {
      return {
        success: false,
        error: `Failed to parse: ${yamlError instanceof Error ? yamlError.message : 'Invalid format'}`,
      };
    }
  }
}

/**
 * Validate basic OpenAPI structure
 */
function validateOpenAPI(data: any): ParseResult {
  if (!data || typeof data !== 'object') {
    return {
      success: false,
      error: 'Invalid OpenAPI specification: must be an object',
    };
  }

  // Check for required fields
  if (!data.openapi && !data.swagger) {
    return {
      success: false,
      error: 'Missing required field: openapi or swagger version',
    };
  }

  if (!data.info) {
    return {
      success: false,
      error: 'Missing required field: info',
    };
  }

  if (!data.info.title) {
    return {
      success: false,
      error: 'Missing required field: info.title',
    };
  }

  if (!data.info.version) {
    return {
      success: false,
      error: 'Missing required field: info.version',
    };
  }

  if (!data.paths) {
    return {
      success: false,
      error: 'Missing required field: paths',
    };
  }

  return {
    success: true,
    data: data as OpenAPISpec,
  };
}

/**
 * Format JSON with proper indentation
 */
export function formatJSON(content: string): string {
  try {
    const data = JSON.parse(content);
    return JSON.stringify(data, null, 2);
  } catch (error) {
    // If it's not valid JSON, try YAML
    try {
      const data = yaml.load(content);
      return JSON.stringify(data, null, 2);
    } catch (yamlError) {
      throw new Error('Unable to format: invalid JSON/YAML');
    }
  }
}
