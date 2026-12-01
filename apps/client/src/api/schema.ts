import type { components } from './schema.gen';

/**
 * A schema from the API contract with every field present. springdoc marks no record field as
 * required, but the API serializes all of them (Jackson's default inclusion), null included.
 */
export type Schema<K extends keyof components['schemas']> = Required<components['schemas'][K]>;
