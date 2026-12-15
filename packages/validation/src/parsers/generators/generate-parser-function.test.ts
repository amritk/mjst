import type { JSONSchema } from 'json-schema-typed/draft-2020-12'
import { describe, expect, it } from 'vitest'

import { evalGenerated } from './differential.test-utils'
import { generateParserFunction, generateShapeValidator } from './generate-parser-function'

describe('generate-parser-function', () => {
  it('generates parser function for simple object schema', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        name: { type: 'string' },
        age: { type: 'number' },
      },
      required: ['name'],
    }

    const result = generateParserFunction(schema, 'User')
    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {
        name: "",
      };
  const _name = input["name"];
  const _age = input["age"];
  if (typeof _name === "string" && (_age === undefined || typeof _age === "number")) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
    name: typeof _name === "string" ? _name : (_name !== undefined ? String(_name) : ""),
  };
  if (_age !== undefined) out["age"] = typeof _age === "number" ? _age : (Number.isFinite(Number(_age)) ? Number(_age) : 0);
  return out as unknown as User;
}`,
    )
  })

  it('generates parser function with correct type name', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
      },
    }

    const result = generateParserFunction(schema, 'Product')
    expect(result).toBe(
      `export const parseProduct = (input: unknown): Product => {
  if (!isObject(input)) return {} as Product;
  const _id = input["id"];
  if ((_id === undefined || typeof _id === "number")) return { ...input } as Product;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_id !== undefined) out["id"] = typeof _id === "number" ? _id : (Number.isFinite(Number(_id)) ? Number(_id) : 0);
  return out as unknown as Product;
}`,
    )
  })

  it('handles object schema without properties', () => {
    const schema: JSONSchema = {
      type: 'object',
    }

    const result = generateParserFunction(schema, 'Empty')
    expect(result).toBe(
      'export const parseEmpty = (input: unknown): Empty => isObject(input) ? { ...input } as Empty : {} as Empty;',
    )
  })

  it('handles non-object schema with type validation', () => {
    const schema: JSONSchema = {
      type: 'string',
    }

    const result = generateParserFunction(schema, 'StringType')
    expect(result).toBe(
      'export const parseStringType = (input: unknown): StringType => (typeof input === "string" ? input : (input !== undefined ? String(input) : "")) as StringType;',
    )
  })

  // A scalar definition coerces the way a property of the same type does. It
  // used to repair `"-1"` to `0` through a `$ref` to `{ type: 'number' }` while
  // the same schema inline as a property coerced it to `-1`.
  it('coerces a scalar definition the way it coerces a property of that type', () => {
    const parse = (type: string) =>
      evalGenerated<(input: unknown) => unknown>(generateParserFunction({ type } as JSONSchema, 'T'), 'parseT')

    expect(parse('number')('-1')).toBe(-1)
    expect(parse('integer')('7')).toBe(7)
    expect(parse('boolean')('true')).toBe(true)
    expect(parse('string')(5)).toBe('5')
    // A missing value takes the type's default, not a stringified `undefined`.
    expect(parse('string')(undefined)).toBe('')
    expect(parse('number')(undefined)).toBe(0)
  })

  it('handles schema with required fields', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        name: { type: 'string' },
        email: { type: 'string' },
      },
      required: ['id', 'name'],
    }

    const result = generateParserFunction(schema, 'User')

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {
        id: 0,
        name: "",
      };
  const _id = input["id"];
  const _name = input["name"];
  const _email = input["email"];
  if (typeof _id === "number" && typeof _name === "string" && (_email === undefined || typeof _email === "string")) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
    id: typeof _id === "number" ? _id : (_id !== undefined ? (Number.isFinite(Number(_id)) ? Number(_id) : 0) : 0),
    name: typeof _name === "string" ? _name : (_name !== undefined ? String(_name) : ""),
  };
  if (_email !== undefined) out["email"] = typeof _email === "string" ? _email : String(_email);
  return out as unknown as User;
}`,
    )
  })

  it('handles schema with optional fields', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        description: { type: 'string' },
      },
      required: ['id'],
    }

    const result = generateParserFunction(schema, 'Item')

    expect(result).toBe(
      `export const parseItem = (input: unknown): Item => {
  if (!isObject(input)) return {
        id: 0,
      };
  const _id = input["id"];
  const _description = input["description"];
  if (typeof _id === "number" && (_description === undefined || typeof _description === "string")) return { ...input } as Item;
  const out: Record<string, unknown> = {
    ...input,
    id: typeof _id === "number" ? _id : (_id !== undefined ? (Number.isFinite(Number(_id)) ? Number(_id) : 0) : 0),
  };
  if (_description !== undefined) out["description"] = typeof _description === "string" ? _description : String(_description);
  return out as unknown as Item;
}`,
    )
  })

  it('handles non-schema object properties', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        validProp: { type: 'string' },
        invalidProp: true,
      },
    }

    const result = generateParserFunction(schema, 'Mixed')

    expect(result).toBe(
      `export const parseMixed = (input: unknown): Mixed => {
  if (!isObject(input)) return {} as Mixed;
  const _validProp = input["validProp"];
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_validProp !== undefined) out["validProp"] = typeof _validProp === "string" ? _validProp : String(_validProp);
  return out as unknown as Mixed;
}`,
    )
  })

  it('generates parser without useRefImports by default', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contact: { $ref: '#/$defs/Contact' },
      },
    }

    const result = generateParserFunction(schema, 'User')

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _contact = input["contact"];
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_contact !== undefined) out["contact"] = _contact;
  return out as unknown as User;
}`,
    )
  })

  it('generates ref parser call when useRefImports is true for required field', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contact: { $ref: '#/$defs/Contact' },
      },
      required: ['contact'],
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {
        contact: parseContact(undefined),
      };
  const _contact = input["contact"];
  if (validateContactShape(_contact)) return { ...input } as User;
  return {
    ...input,
    contact: parseContact(_contact),
  } as unknown as User;
}`,
    )
  })

  it('generates ref parser call when useRefImports is true for optional field', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contact: { $ref: '#/$defs/Contact' },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _contact = input["contact"];
  if ((_contact === undefined || validateContactShape(_contact))) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_contact !== undefined) out["contact"] = parseContact(_contact);
  return out as unknown as User;
}`,
    )
  })

  it('generates array ref parser call for required array with ref items', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contacts: {
          type: 'array',
          items: { $ref: '#/$defs/Contact' },
        },
      },
      required: ['contacts'],
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {
        contacts: [],
      };
  const _contacts = input["contacts"];
  if (Array.isArray(_contacts) && _contacts.every(validateContactShape)) return { ...input } as User;
  return {
    ...input,
    contacts: validateArray(_contacts, parseContact),
  } as unknown as User;
}`,
    )
  })

  it('generates array ref parser call for optional array with ref items', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contacts: {
          type: 'array',
          items: { $ref: '#/$defs/Contact' },
        },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _contacts = input["contacts"];
  if ((_contacts === undefined || Array.isArray(_contacts) && _contacts.every(validateContactShape))) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_contacts !== undefined) out["contacts"] = validateArray(_contacts, parseContact);
  return out as unknown as User;
}`,
    )
  })

  it('does not generate array ref parser when useRefImports is false', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contacts: {
          type: 'array',
          items: { $ref: '#/$defs/Contact' },
        },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: false })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _contacts = input["contacts"];
  if ((_contacts === undefined || Array.isArray(_contacts))) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_contacts !== undefined) out["contacts"] = Array.isArray(_contacts) ? _contacts : [];
  return out as unknown as User;
}`,
    )
  })

  it('handles object with additionalProperties as object', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: {
        type: 'string',
      },
    }

    const result = generateParserFunction(schema, 'StringMap')

    expect(result).toBe(
      'export const parseStringMap = (input: unknown): StringMap => validateRecord(input, (value: unknown) => typeof value === "string" ? value : "") as StringMap;',
    )
  })

  it('handles object with additionalProperties as ref without useRefImports', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: {
        $ref: '#/$defs/Contact',
      },
    }

    const result = generateParserFunction(schema, 'ContactMap', { useRefImports: false })

    expect(result).toBe(
      `export const parseContactMap = (input: unknown): ContactMap => isObject(input) ? { ...input } as ContactMap : {};`,
    )
  })

  it('handles object with additionalProperties as ref with useRefImports', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: {
        $ref: '#/$defs/Contact',
      },
    }

    const result = generateParserFunction(schema, 'ContactMap', { useRefImports: true })

    expect(result).toBe(
      `export const parseContactMap = (input: unknown): ContactMap => validateRecord(input, parseContact) as ContactMap;`,
    )
  })

  it('handles object with additionalProperties false', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: false,
    }

    const result = generateParserFunction(schema, 'Strict')

    expect(result).toBe(
      'export const parseStrict = (input: unknown): Strict => isObject(input) ? { ...input } as Strict : {} as Strict;',
    )
  })

  it('returns a declared-key field literal (not a spread) on the strict fast path', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'number' },
        name: { type: 'string' },
      },
      required: ['id', 'name'],
    }

    const result = generateParserFunction(schema, 'Strict', { strict: true })

    // The deep guard already proved the key set is exactly the declared
    // properties — with every property required, via a key count rather than a
    // per-key walk — so the fast path builds an explicit literal (faster than a
    // generic spread and a stable shape) rather than `{ ...input }`. By default
    // the count is the prototype-guarded `Object.keys` expression, one more
    // term of the guard.
    expect(result).toContain(
      'if (typeof _id === "number" && typeof _name === "string" && Object.getPrototypeOf(input) === Object.prototype && Object.keys(input).length === 2) return {\n' +
        '    id: _id,\n' +
        '    name: _name,\n' +
        '  } as unknown as Strict;',
    )
    expect(result).not.toContain('_keyCount')
    expect(result).not.toContain('_hasOnlyKnownKeysStrict')
    expect(result).not.toContain('return { ...input } as Strict;')

    // `count-enumerable` counts with `for…in` instead, as statements behind the
    // chain, with no keys array and no prototype guard.
    const enumerable = generateParserFunction(schema, 'Strict', { strict: true, unknownKeys: 'count-enumerable' })
    expect(enumerable).toContain(
      'if (typeof _id === "number" && typeof _name === "string") {\n' +
        '    let _keyCount = 0;\n' +
        '    for (const _k in input) _keyCount++;\n' +
        '    if (_keyCount === 2) return {\n' +
        '      id: _id,\n' +
        '      name: _name,\n' +
        '    } as unknown as Strict;\n' +
        '  }',
    )
    expect(enumerable).not.toContain('Object.keys(input)')
    expect(enumerable).not.toContain('Object.getPrototypeOf(input)')

    for (const source of [result, enumerable]) {
      const parse = evalGenerated<(input: unknown) => Record<string, unknown>>(source, 'parseStrict')
      expect(parse({ id: 1, name: 'a' })).toEqual({ id: 1, name: 'a' })
      expect(() => parse({ id: 1, name: 'a', extra: true })).toThrow('unknown property "extra"')
      // The count matches (2 keys) but a required key is missing — the typed
      // checks keep the count form sound and route this to the slow-path throw.
      expect(() => parse({ id: 1, extra: true })).toThrow("missing required property 'name'")
    }
  })

  it('handles complex object with multiple property types', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        name: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        metadata: { type: 'object' },
        isActive: { type: 'boolean' },
      },
      required: ['id', 'name'],
    }

    const result = generateParserFunction(schema, 'Complex')

    expect(result).toBe(
      `export const parseComplex = (input: unknown): Complex => {
  if (!isObject(input)) return {
        id: 0,
        name: "",
      };
  const _id = input["id"];
  const _name = input["name"];
  const _tags = input["tags"];
  const _metadata = input["metadata"];
  const _isActive = input["isActive"];
  if (typeof _id === "number" && typeof _name === "string" && (_tags === undefined || Array.isArray(_tags) && _tags.every((_it: unknown) => typeof _it === "string")) && (_metadata === undefined || isObject(_metadata)) && (_isActive === undefined || typeof _isActive === "boolean")) return { ...input } as Complex;
  const out: Record<string, unknown> = {
    ...input,
    id: typeof _id === "number" ? _id : (_id !== undefined ? (Number.isFinite(Number(_id)) ? Number(_id) : 0) : 0),
    name: typeof _name === "string" ? _name : (_name !== undefined ? String(_name) : ""),
  };
  if (_tags !== undefined) out["tags"] = (Array.isArray(_tags) ? (_tags as unknown[]).map((_it) => typeof _it === "string" ? _it : String(_it)) : []);
  if (_metadata !== undefined) out["metadata"] = isObject(_metadata) ? _metadata : typeof _metadata === "object" && _metadata !== null ? _metadata : {};
  if (_isActive !== undefined) out["isActive"] = typeof _isActive === "boolean" ? _isActive : ((_b) => _b === "true" || _b === "yes" || _b === "y" || _b === "on" || _b === "1" || _b === 1 || _b === true ? true : _b === "false" || _b === "no" || _b === "n" || _b === "off" || _b === "0" || _b === "" || _b === 0 || _b === false ? false : false)(typeof _isActive === "string" ? _isActive.trim().toLowerCase() : _isActive);
  return out as unknown as Complex;
}`,
    )
  })

  it('handles schema with kebab-case ref names', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        externalDoc: { $ref: '#/$defs/external-documentation' },
      },
    }

    const result = generateParserFunction(schema, 'ApiSpec', { useRefImports: true })

    expect(result).toBe(
      `export const parseApiSpec = (input: unknown): ApiSpec => {
  if (!isObject(input)) return {} as ApiSpec;
  const _externalDoc = input["externalDoc"];
  if ((_externalDoc === undefined || validateExternalDocumentationShape(_externalDoc))) return { ...input } as ApiSpec;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_externalDoc !== undefined) out["externalDoc"] = parseExternalDocumentation(_externalDoc);
  return out as unknown as ApiSpec;
}`,
    )
  })

  it('handles schema with multiple refs', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contact: { $ref: '#/$defs/Contact' },
        address: { $ref: '#/$defs/Address' },
        company: { $ref: '#/$defs/Company' },
      },
      required: ['contact'],
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {
        contact: parseContact(undefined),
      };
  const _contact = input["contact"];
  const _address = input["address"];
  const _company = input["company"];
  if (validateContactShape(_contact) && (_address === undefined || validateAddressShape(_address)) && (_company === undefined || validateCompanyShape(_company))) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
    contact: parseContact(_contact),
  };
  if (_address !== undefined) out["address"] = parseAddress(_address);
  if (_company !== undefined) out["company"] = parseCompany(_company);
  return out as unknown as User;
}`,
    )
  })

  it('handles mixed ref and non-ref properties', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        contact: { $ref: '#/$defs/Contact' },
        name: { type: 'string' },
      },
      required: ['id', 'name'],
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {
        id: 0,
        name: "",
      };
  const _id = input["id"];
  const _contact = input["contact"];
  const _name = input["name"];
  if (typeof _id === "number" && (_contact === undefined || validateContactShape(_contact)) && typeof _name === "string") return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
    id: typeof _id === "number" ? _id : (_id !== undefined ? (Number.isFinite(Number(_id)) ? Number(_id) : 0) : 0),
  };
  if (_contact !== undefined) out["contact"] = parseContact(_contact);
  out["name"] = typeof _name === "string" ? _name : (_name !== undefined ? String(_name) : "");
  return out as unknown as User;
}`,
    )
  })

  it('handles array without ref items when useRefImports is true', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        tags: {
          type: 'array',
          items: { type: 'string' },
        },
      },
    }

    const result = generateParserFunction(schema, 'Tagged', { useRefImports: true })

    expect(result).toBe(
      `export const parseTagged = (input: unknown): Tagged => {
  if (!isObject(input)) return {} as Tagged;
  const _tags = input["tags"];
  if ((_tags === undefined || Array.isArray(_tags) && _tags.every((_it: unknown) => typeof _it === "string"))) return { ...input } as Tagged;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_tags !== undefined) out["tags"] = (Array.isArray(_tags) ? (_tags as unknown[]).map((_it) => typeof _it === "string" ? _it : String(_it)) : []);
  return out as unknown as Tagged;
}`,
    )
  })

  it('handles array without items property', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        items: {
          type: 'array',
        },
      },
    }

    const result = generateParserFunction(schema, 'ItemsContainer', { useRefImports: true })

    expect(result).toBe(
      `export const parseItemsContainer = (input: unknown): ItemsContainer => {
  if (!isObject(input)) return {} as ItemsContainer;
  const _items = input["items"];
  if ((_items === undefined || Array.isArray(_items))) return { ...input } as ItemsContainer;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_items !== undefined) out["items"] = Array.isArray(_items) ? _items : [];
  return out as unknown as ItemsContainer;
}`,
    )
  })

  it('handles non-array type with ref when useRefImports is true', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contact: { $ref: '#/$defs/Contact' },
        age: { type: 'number' },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _contact = input["contact"];
  const _age = input["age"];
  if ((_contact === undefined || validateContactShape(_contact)) && (_age === undefined || typeof _age === "number")) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_contact !== undefined) out["contact"] = parseContact(_contact);
  if (_age !== undefined) out["age"] = typeof _age === "number" ? _age : (Number.isFinite(Number(_age)) ? Number(_age) : 0);
  return out as unknown as User;
}`,
    )
  })

  it('handles empty properties object', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {},
    }

    const result = generateParserFunction(schema, 'Empty')

    expect(result).toBe(
      `export const parseEmpty = (input: unknown): Empty => {
  if (!isObject(input)) return {} as Empty;
  return {
    ...input,
  } as unknown as Empty;
}`,
    )
  })

  it('handles schema with only non-schema object properties', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        prop1: true,
        prop2: false,
        prop3: true,
      },
    }

    const result = generateParserFunction(schema, 'AllInvalid')

    expect(result).toBe(
      `export const parseAllInvalid = (input: unknown): AllInvalid => {
  if (!isObject(input)) return {} as AllInvalid;
  return {
    ...input,
  } as unknown as AllInvalid;
}`,
    )
  })

  it('generates correct parser name for PascalCase type names', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
      },
    }

    const result = generateParserFunction(schema, 'MyCustomType')

    expect(result).toBe(
      `export const parseMyCustomType = (input: unknown): MyCustomType => {
  if (!isObject(input)) return {} as MyCustomType;
  const _id = input["id"];
  if ((_id === undefined || typeof _id === "number")) return { ...input } as MyCustomType;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_id !== undefined) out["id"] = typeof _id === "number" ? _id : (Number.isFinite(Number(_id)) ? Number(_id) : 0);
  return out as unknown as MyCustomType;
}`,
    )
  })

  it('generates correct parser name for camelCase type names', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
      },
    }

    const result = generateParserFunction(schema, 'myCustomType')

    expect(result).toBe(
      `export const parsemyCustomType = (input: unknown): myCustomType => {
  if (!isObject(input)) return {} as myCustomType;
  const _id = input["id"];
  if ((_id === undefined || typeof _id === "number")) return { ...input } as myCustomType;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_id !== undefined) out["id"] = typeof _id === "number" ? _id : (Number.isFinite(Number(_id)) ? Number(_id) : 0);
  return out as unknown as myCustomType;
}`,
    )
  })

  it('handles object schema with properties property but no type', () => {
    const schema: JSONSchema = {
      properties: {
        name: { type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'Implicit')

    expect(result).toBe(
      `export const parseImplicit = (input: unknown): Implicit => {
  if (!isObject(input)) return {} as Implicit;
  const _name = input["name"];
  if ((_name === undefined || typeof _name === "string")) return { ...input } as Implicit;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_name !== undefined) out["name"] = typeof _name === "string" ? _name : String(_name);
  return out as unknown as Implicit;
}`,
    )
  })

  it('handles additionalProperties as true', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: true,
    }

    const result = generateParserFunction(schema, 'AnyAdditional')

    expect(result).toBe(
      'export const parseAnyAdditional = (input: unknown): AnyAdditional => isObject(input) ? { ...input } as AnyAdditional : {} as AnyAdditional;',
    )
  })

  it('handles additionalProperties with string type by validating values', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: {
        type: 'string',
      },
    }

    const result = generateParserFunction(schema, 'MapOfStrings', { useRefImports: true })

    expect(result).toBe(
      'export const parseMapOfStrings = (input: unknown): MapOfStrings => validateRecord(input, (value: unknown) => typeof value === "string" ? value : "") as MapOfStrings;',
    )
  })

  it('handles additionalProperties with array type by validating values', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: {
        type: 'array',
        items: {
          type: 'string',
        },
      },
    }

    const result = generateParserFunction(schema, 'SecurityRequirement', { useRefImports: true })

    expect(result).toBe(
      'export const parseSecurityRequirement = (input: unknown): SecurityRequirement => validateRecord(input, (value: unknown) => Array.isArray(value) ? value : []) as SecurityRequirement;',
    )
  })

  it('handles array with items as boolean schema', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        data: {
          type: 'array',
          items: true,
        },
      },
    }

    const result = generateParserFunction(schema, 'Container', { useRefImports: true })

    expect(result).toBe(
      `export const parseContainer = (input: unknown): Container => {
  if (!isObject(input)) return {} as Container;
  const _data = input["data"];
  if ((_data === undefined || Array.isArray(_data))) return { ...input } as Container;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_data !== undefined) out["data"] = Array.isArray(_data) ? _data : [];
  return out as unknown as Container;
}`,
    )
  })

  it('handles ref with complex path', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        nested: { $ref: '#/$defs/deeply/nested/Type' },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _nested = input["nested"];
  if ((_nested === undefined || validateDeeplyTypeShape(_nested))) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_nested !== undefined) out["nested"] = parseDeeplyType(_nested);
  return out as unknown as User;
}`,
    )
  })

  it('handles multiple array properties with refs', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contacts: {
          type: 'array',
          items: { $ref: '#/$defs/Contact' },
        },
        addresses: {
          type: 'array',
          items: { $ref: '#/$defs/Address' },
        },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _contacts = input["contacts"];
  const _addresses = input["addresses"];
  if ((_contacts === undefined || Array.isArray(_contacts) && _contacts.every(validateContactShape)) && (_addresses === undefined || Array.isArray(_addresses) && _addresses.every(validateAddressShape))) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_contacts !== undefined) out["contacts"] = validateArray(_contacts, parseContact);
  if (_addresses !== undefined) out["addresses"] = validateArray(_addresses, parseAddress);
  return out as unknown as User;
}`,
    )
  })

  it('handles empty required array', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        name: { type: 'string' },
      },
      required: [],
    }

    const result = generateParserFunction(schema, 'User')

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _id = input["id"];
  const _name = input["name"];
  if ((_id === undefined || typeof _id === "number") && (_name === undefined || typeof _name === "string")) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_id !== undefined) out["id"] = typeof _id === "number" ? _id : (Number.isFinite(Number(_id)) ? Number(_id) : 0);
  if (_name !== undefined) out["name"] = typeof _name === "string" ? _name : String(_name);
  return out as unknown as User;
}`,
    )
  })

  it('handles schema with undefined required property', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
      },
    }

    const result = generateParserFunction(schema, 'User')

    expect(result).toBe(
      `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {} as User;
  const _id = input["id"];
  if ((_id === undefined || typeof _id === "number")) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_id !== undefined) out["id"] = typeof _id === "number" ? _id : (Number.isFinite(Number(_id)) ? Number(_id) : 0);
  return out as unknown as User;
}`,
    )
  })

  it('generates parser for additionalProperties with ref and validates input type', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: {
        $ref: '#/$defs/Value',
      },
    }

    const result = generateParserFunction(schema, 'Map', { useRefImports: true })

    expect(result).toBe(`export const parseMap = (input: unknown): Map => validateRecord(input, parseValue) as Map;`)
  })

  it('generates a simple object pass-through parser for allOf-only schema', () => {
    // A schema with only allOf refs and type: object but no properties generates
    // a simple spread parser since there is nothing to specifically parse.
    const schema: JSONSchema = {
      type: 'object',
      allOf: [{ $ref: '#/$defs/type-apikey' }, { $ref: '#/$defs/type-http-bearer' }, { $ref: '#/$defs/type-oauth2' }],
    }

    const result = generateParserFunction(schema, 'SecurityScheme', { useRefImports: true })

    expect(result).toBe(
      `export const parseSecurityScheme = (input: unknown): SecurityScheme => isObject(input) ? { ...input } as SecurityScheme : {} as SecurityScheme;`,
    )
  })

  it('generates a parser for the components object', () => {
    const components: JSONSchema.Object = {
      type: 'object',
      properties: {
        responses: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/response' },
        },
        parameters: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/parameter' },
        },
        headers: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/header' },
        },
        pathItems: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/path-item' },
        },
      },
    }

    const result = generateParserFunction(components, 'Components', { useRefImports: true })
    expect(result).toBe(
      `export const parseComponents = (input: unknown): Components => {
  if (!isObject(input)) return {} as Components;
  const _responses = input["responses"];
  const _parameters = input["parameters"];
  const _headers = input["headers"];
  const _pathItems = input["pathItems"];
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_responses !== undefined) out["responses"] = validateRecord(_responses, parseResponse);
  if (_parameters !== undefined) out["parameters"] = validateRecord(_parameters, parseParameter);
  if (_headers !== undefined) out["headers"] = validateRecord(_headers, parseHeader);
  if (_pathItems !== undefined) out["pathItems"] = validateRecord(_pathItems, parsePathItem);
  return out as unknown as Components;
}`,
    )
  })

  it('handles ref schema with conditional if/then/else logic', () => {
    const schema: JSONSchema = {
      if: { type: 'object', required: ['$ref'] },
      then: { $ref: '#/$defs/reference' },
      else: { $ref: '#/$defs/callbacks' },
    }

    const result = generateParserFunction(schema, 'Conditional')
    expect(result).toBe(
      `export const parseConditional = (input: unknown): Conditional | Reference =>
  hasRef(input) ? parseReference(input) : parseCallbacks(input)
      `,
    )
  })

  it('handles OpenAPI paths schema with patternProperties', () => {
    // This is the actual schema from OpenAPI 3.1.2 for the paths object
    const schema: JSONSchema = {
      type: 'object',
      patternProperties: {
        '^/': { $ref: '#/$defs/path-item' },
      },
      $ref: '#/$defs/specification-extensions',
      unevaluatedProperties: false,
    }

    const result = generateParserFunction(schema, 'Paths', { useRefImports: true })

    expect(result).toBe(
      `export const parsePaths = (input: unknown): Paths => {
  if (!isObject(input)) {
    return {} as unknown as Paths;
  }
  const result = {
    ...input,
  } as unknown as Paths;
  for (const key in input) {
    if (key.startsWith("/")) {
      const value = input[key];
      (result as Record<string, unknown>)[key] = parsePathItem(value);
    }
  }
  return result;
};`,
    )
  })

  it('generates a simple object pass-through parser for allOf-only schema with multiple subtypes', () => {
    // With the OpenAPI SecurityScheme dispatcher logic removed, a schema that only has
    // allOf refs and no fixed properties generates a simple spread parser.
    const schema: JSONSchema = {
      type: 'object',
      allOf: [
        { $ref: '#/$defs/type-apikey' },
        { $ref: '#/$defs/type-http' },
        { $ref: '#/$defs/type-http-bearer' },
        { $ref: '#/$defs/type-oauth2' },
        { $ref: '#/$defs/type-oidc' },
      ],
    }

    const result = generateParserFunction(schema, 'SecurityScheme', { useRefImports: true })

    expect(result).toBe(
      `export const parseSecurityScheme = (input: unknown): SecurityScheme => isObject(input) ? { ...input } as SecurityScheme : {} as SecurityScheme;`,
    )
  })

  it('documents the difference: webhooks uses additionalProperties and works correctly', () => {
    // This is how webhooks is defined in OpenAPI - uses additionalProperties instead of patternProperties
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: { $ref: '#/$defs/path-item' },
    }

    const result = generateParserFunction(schema, 'Webhooks', { useRefImports: true })

    // This works correctly because additionalProperties is handled
    expect(result).toBe(
      `export const parseWebhooks = (input: unknown): Webhooks => validateRecord(input, parsePathItem) as Webhooks;`,
    )
    expect(result).not.toContain('input as Webhooks')
  })

  it('handles simple patternProperties with $ref', () => {
    // A simpler case with just patternProperties
    const schema: JSONSchema = {
      type: 'object',
      patternProperties: {
        '^/': { $ref: '#/$defs/path-item' },
      },
    }

    const result = generateParserFunction(schema, 'SimplePaths', { useRefImports: true })

    expect(result).toBe(
      `export const parseSimplePaths = (input: unknown): SimplePaths => {
  if (!isObject(input)) {
    return {} as unknown as SimplePaths;
  }
  const result = {
    ...input,
  } as unknown as SimplePaths;
  for (const key in input) {
    if (key.startsWith("/")) {
      const value = input[key];
      (result as Record<string, unknown>)[key] = parsePathItem(value);
    }
  }
  return result;
};`,
    )
  })

  it('generates consistent code for optional direct $ref properties in Document-like schemas', () => {
    // This simulates the OpenAPI Document schema structure
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        openapi: { type: 'string' },
        info: { $ref: '#/$defs/info' },
        servers: {
          type: 'array',
          items: { $ref: '#/$defs/server' },
        },
        paths: { $ref: '#/$defs/paths' },
        webhooks: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/path-item' },
        },
        components: { $ref: '#/$defs/components' },
        externalDocs: { $ref: '#/$defs/external-documentation' },
      },
      required: ['openapi', 'info'],
    }

    const result = generateParserFunction(schema, 'Document', { useRefImports: true })
    expect(result).toBe(`export const parseDocument = (input: unknown): Document => {
  if (!isObject(input)) return {
        openapi: "",
        info: parseInfo(undefined),
      };
  const _openapi = input["openapi"];
  const _info = input["info"];
  const _servers = input["servers"];
  const _paths = input["paths"];
  const _webhooks = input["webhooks"];
  const _components = input["components"];
  const _externalDocs = input["externalDocs"];
  const out: Record<string, unknown> = {
    ...input,
    openapi: typeof _openapi === "string" ? _openapi : (_openapi !== undefined ? String(_openapi) : ""),
    info: parseInfo(_info),
  };
  if (_servers !== undefined) out["servers"] = validateArray(_servers, parseServer);
  if (_paths !== undefined) out["paths"] = parsePaths(_paths);
  if (_webhooks !== undefined) out["webhooks"] = validateRecord(_webhooks, parsePathItem);
  if (_components !== undefined) out["components"] = parseComponents(_components);
  if (_externalDocs !== undefined) out["externalDocs"] = parseExternalDocumentation(_externalDocs);
  return out as unknown as Document;
}`)
  })

  it('generates parser for components-like schema with $dynamicRef and record properties', () => {
    // Tests that $dynamicRef in additionalProperties generates the schema pass-through,
    // while plain $ref properties generate proper validateRecord calls.
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        schemas: {
          type: 'object',
          additionalProperties: { $dynamicRef: '#meta' },
        },
        responses: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/response' },
        },
        parameters: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/parameter' },
        },
        pathItems: {
          type: 'object',
          additionalProperties: { $ref: '#/$defs/path-item' },
        },
      },
    }

    const result = generateParserFunction(schema, 'Components', { useRefImports: true })
    expect(result).toBe(
      `export const parseComponents = (input: unknown): Components => {
  if (!isObject(input)) return {} as Components;
  const _schemas = input["schemas"];
  const _responses = input["responses"];
  const _parameters = input["parameters"];
  const _pathItems = input["pathItems"];
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_schemas !== undefined) out["schemas"] = isObject(_schemas) ? _schemas : typeof _schemas === "object" && _schemas !== null ? _schemas : {};
  if (_responses !== undefined) out["responses"] = validateRecord(_responses, parseResponse);
  if (_parameters !== undefined) out["parameters"] = validateRecord(_parameters, parseParameter);
  if (_pathItems !== undefined) out["pathItems"] = validateRecord(_pathItems, parsePathItem);
  return out as unknown as Components;
}`,
    )
  })

  it('generates combined parser for schema with both properties and patternProperties', () => {
    // A schema with a known property and patternProperties for dynamic keys
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        default: { $ref: '#/$defs/response' },
      },
      patternProperties: {
        '^[1-5](?:[0-9]{2}|XX)$': { $ref: '#/$defs/response' },
      },
    }

    const result = generateParserFunction(schema, 'Responses', { useRefImports: true })

    expect(result).toBe(
      `export const parseResponses = (input: unknown): Responses => {
  if (!isObject(input)) {
    return {} as unknown as Responses;
  }
  const result = {
    ...input,
    ...(input["default"] !== undefined && { default: parseResponse(input["default"]) }),
  } as unknown as Responses;
  for (const key in input) {
    if (/^[1-5](?:[0-9]{2}|XX)$/u.test(key)) {
      const value = input[key];
      (result as Record<string, unknown>)[key] = parseResponse(value);
    }
  }
  return result;
};`,
    )
  })

  it('falls back to object parser when patternProperties has no $ref and useRefImports is false', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        default: { $ref: '#/$defs/response' },
      },
      patternProperties: {
        '^[1-5]': { type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'Responses', { useRefImports: false })

    // Without useRefImports, falls back to regular object parser
    expect(result).toContain('isObject(input)')
    expect(result).toContain('out["default"] = ')
    expect(result).not.toContain('for (const [key, value]')
  })

  it('generates parser for schema object with $dynamicRef in additionalProperties', () => {
    // This tests the JSON Schema 2020-12 $dynamicRef feature used in OpenAPI 3.1.2
    // for the schemas property which can contain any valid JSON Schema
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: {
        $dynamicRef: '#meta',
      },
    }

    const result = generateParserFunction(schema, 'Schema', { useRefImports: true })

    // Schema is a special case: whatever it declares, the parser passes it through.
    expect(result).toContain('return input as Schema')
    expect(result).toContain('if (!isObject(input))')
    expect(result).toContain('return {} as Schema')
    // …but only as far as the declared type goes. `type: 'object'` renders a type
    // with no boolean in it, so a boolean branch casting to it is `TS2352` — the
    // generated file would not compile.
    expect(result).not.toContain("if (typeof input === 'boolean')")
  })

  it('omits the meta-schema boolean branch for an untyped Schema def with an object shape', () => {
    // No `type`, so JSON Schema would accept a boolean — but `properties` is what
    // decides the rendered type, and it has no boolean in it. Casting to it is
    // `TS2352`, so the pass-through parser did not compile.
    const schema: JSONSchema = { properties: { a: { type: 'string' } } } as JSONSchema

    const result = generateParserFunction(schema, 'Schema', { useRefImports: true })

    expect(result).not.toContain("if (typeof input === 'boolean')")
  })

  it('omits the meta-schema boolean branch for a Schema def that delegates its type', () => {
    // `export type Schema = A | B` has no boolean in it, so the branch's cast is
    // `TS2352`. What the rendered type spells is the question, and a composition
    // keyword means this node does not decide it.
    for (const schema of [
      { allOf: [{ $ref: '#/$defs/base' }] },
      { oneOf: [{ $ref: '#/$defs/a' }, { $ref: '#/$defs/b' }] },
      { $ref: '#/$defs/base' },
    ] as JSONSchema[]) {
      const result = generateParserFunction(schema, 'Schema', { useRefImports: true })

      expect(result).not.toContain("if (typeof input === 'boolean')")
    }
  })

  it('keeps the meta-schema boolean branch when the schema admits the boolean shorthand', () => {
    // How OpenAPI 3.1 and 3.2 declare their schema object: a JSON Schema is
    // either an object or a boolean, and the emitted type says so.
    const schema: JSONSchema = { type: ['object', 'boolean'] } as JSONSchema

    const result = generateParserFunction(schema, 'Schema', { useRefImports: true })

    expect(result).toContain("if (typeof input === 'boolean')")
    expect(result).toContain('return input as Schema')
  })

  it('does not apply the meta-schema pass-through to a root type named Schema', () => {
    // A `schema.json` file with no title now derives the root type name
    // `Schema`; the OpenAPI meta-schema heuristic (keyed on that literal name)
    // must not turn the root parser into a validation-free pass-through.
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        name: { type: 'string' },
        count: { type: 'number' },
      },
      required: ['name'],
    }

    const result = generateParserFunction(schema, 'Schema', { useRefImports: true, strict: true, isRoot: true })

    // Real object validation instead of the boolean/`{} as Schema` pass-through.
    expect(result).not.toContain('return {} as Schema')
    expect(result).toContain('name')
  })

  it('uses bracket notation for hyphenated property keys with $ref', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        'x-linkedin': { $ref: '#/$defs/extension' },
      },
    }

    const result = generateParserFunction(schema, 'InfoExtensions', { useRefImports: true })

    expect(result).toContain('input["x-linkedin"]')
    expect(result).toContain('out["x-linkedin"] = ')
    expect(result).not.toContain('input["x"]-linkedin')
  })

  it('uses bracket notation for hyphenated property keys with validation', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        'x-custom': { type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'Test')

    expect(result).toContain('input["x-custom"]')
    expect(result).toContain('out["x-custom"] = ')
    expect(result).not.toContain('input["x"]-custom')
  })

  it('generates object parser from conditional if/then fragments', () => {
    const schema: JSONSchema = {
      if: {
        properties: {
          type: {
            const: 'http',
          },
        },
      },
      then: {
        properties: {
          scheme: {
            type: 'string',
          },
        },
        required: ['scheme'],
      },
    }

    const result = generateParserFunction(schema, 'TypeHttp', { useRefImports: true })

    expect(result).toContain('isObject(input)')
    expect(result).toContain('type:')
    expect(result).toContain('scheme:')
    expect(result).not.toContain('input as TypeHttp')
  })

  it('generates parser for patternProperties-only schema without explicit type', () => {
    const schema: JSONSchema = {
      patternProperties: {
        '^x-': true,
      },
    }

    const result = generateParserFunction(schema, 'SpecificationExtensions', { useRefImports: true })

    expect(result).toContain('for (const key in input)')
    expect(result).toContain('...input,')
    expect(result).not.toContain('input as SpecificationExtensions')
  })

  it('combined parser strips undeclared keys but keeps pattern matches under additionalProperties false', () => {
    // Mirrors the interpreter: declared properties and pattern-matched keys are
    // kept; keys matching neither are dropped in coerce mode.
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        default: { $ref: '#/$defs/response' },
      },
      patternProperties: {
        '^[1-5](?:[0-9]{2}|XX)$': { $ref: '#/$defs/response' },
      },
      additionalProperties: false,
    }

    const result = generateParserFunction(schema, 'Responses', { useRefImports: true })

    expect(result).not.toContain('...input,')
    expect(result).toContain('if ((key === "default")) continue;')
    expect(result).not.toContain('new Set')

    const parse = evalGenerated<(input: unknown) => Record<string, unknown>>(
      result.replace(/parseResponse\(([^)]*)\)/g, '$1'),
      'parseResponses',
    )
    expect(parse({ default: { a: 1 }, '200': { b: 2 }, nope: { c: 3 } })).toEqual({
      default: { a: 1 },
      '200': { b: 2 },
    })
  })

  it('combined parser throws on undeclared keys under additionalProperties false in strict mode', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { default: { $ref: '#/$defs/response' } },
      patternProperties: {
        '^[1-5](?:[0-9]{2}|XX)$': { $ref: '#/$defs/response' },
      },
      additionalProperties: false,
    }

    const result = generateParserFunction(schema, 'Responses', { useRefImports: true, strict: true })

    const parse = evalGenerated<(input: unknown) => unknown>(
      result.replace(/parseResponse\(([^)]*)\)/g, '$1'),
      'parseResponses',
    )
    expect(() => parse({ default: {}, '200': {} })).not.toThrow()
    expect(() => parse({ default: {}, nope: {} })).toThrow('unknown property "nope"')
  })

  it('combined parser hoists a Set for the known-key skip above the threshold', () => {
    const properties = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, { type: 'string' as const }]))
    const schema: JSONSchema = {
      type: 'object',
      properties,
      patternProperties: { '^x-': { type: 'string' } },
      additionalProperties: false,
    }
    const result = generateParserFunction(schema, 'Wide')

    expect(result).toContain('const _knownKeys = new Set(')
    expect(result).toContain('if (_knownKeys.has(key)) continue;')
  })

  it('pattern-only parser strips non-matching keys under additionalProperties false', () => {
    const schema: JSONSchema = {
      type: 'object',
      patternProperties: {
        '^x-': { type: 'string' },
      },
      additionalProperties: false,
    }

    const result = generateParserFunction(schema, 'Extensions', { useRefImports: true })

    expect(result).not.toContain('...input,')

    const parse = evalGenerated<(input: unknown) => Record<string, unknown>>(result, 'parseExtensions')
    expect(parse({ 'x-foo': 'a', 'x-bar': 'b', nope: 'c' })).toEqual({ 'x-foo': 'a', 'x-bar': 'b' })
  })

  it('pattern-only parser throws on non-matching keys under additionalProperties false in strict mode', () => {
    const schema: JSONSchema = {
      type: 'object',
      patternProperties: {
        '^x-': { type: 'string' },
      },
      additionalProperties: false,
    }

    const result = generateParserFunction(schema, 'Extensions', { useRefImports: true, strict: true })

    const parse = evalGenerated<(input: unknown) => unknown>(result, 'parseExtensions')
    expect(() => parse({ 'x-foo': 'a' })).not.toThrow()
    expect(() => parse({ nope: 'c' })).toThrow('unknown property "nope"')
  })

  it('optimization: inlines variables for simple properties without fast-path', () => {
    // When there's no fast-path, simple properties should be inlined
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        description: { type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'Example')

    // Should NOT cache variables when no fast-path is possible
    // (in this case, fast-path exists, so variables ARE cached)
    expect(result).toContain('const _summary')
    expect(result).toContain('const _description')
  })

  it('optimization: caches variables when fast-path exists', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        name: { type: 'string' },
        age: { type: 'number' },
      },
      required: ['name'],
    }

    const result = generateParserFunction(schema, 'User')

    // Should cache variables because fast-path exists
    expect(result).toContain('const _name = input["name"]')
    expect(result).toContain('const _age = input["age"]')
    // Should have fast-path check
    expect(result).toContain('if (typeof _name === "string"')
    expect(result).toContain('return { ...input } as User')
  })

  it('optimization: removes redundant undefined checks in optional properties', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        description: { type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'Example')

    // The generated code should have the outer undefined check
    expect(result).toContain('if (_summary !== undefined) out["summary"] = ')
    // But should NOT have redundant nested undefined checks in the coercion
    // Count occurrences - should only appear in the outer check, not in String() coercion
    const matches = result.match(/!== undefined/g) || []
    // Should have exactly 2 occurrences (one for each optional property's outer check)
    expect(matches.length).toBe(2)
  })

  it('optimization: inlines properties with $ref when they cannot use fast-path', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contact: { $ref: '#/$defs/Contact' },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    // Should still cache because $ref properties always need caching
    expect(result).toContain('const _contact = input["contact"]')
  })

  it('optimization: caches variables for complex schemas with multiple constraints', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          pattern: '^[A-Z]',
          minLength: 3,
          maxLength: 10,
        },
      },
    }

    const result = generateParserFunction(schema, 'Code')

    // Should cache because property has multiple constraints
    expect(result).toContain('const _code = input["code"]')
  })

  it('optimization: fast-path returns input directly when all properties valid', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        name: { type: 'string' },
      },
      required: ['id'],
    }

    const result = generateParserFunction(schema, 'Item')

    // Should have fast-path that returns a new shallow copy
    expect(result).toContain('return { ...input } as Item')
    // Fast-path check should exist
    expect(result).toContain('if (typeof _id')
    // Should have both fast and slow paths
    expect(result).toContain('return {')
  })

  it('optimization: ref properties participate in deep fast-path via shape predicate', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        contact: { $ref: '#/$defs/Contact' },
        name: { type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'User', { useRefImports: true })

    // Fast-path now handles refs by calling the imported shape predicate.
    expect(result).toContain('validateContactShape(_contact)')
    expect(result).toContain('return { ...input } as User')
    // Slow path still exists for invalid input.
    expect(result).toContain('return {')
  })

  it('optimization: generates efficient code for all optional properties', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        a: { type: 'string' },
        b: { type: 'string' },
        c: { type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'Optional')

    // Should have fast-path for all optional
    expect(result).toContain('return { ...input } as Optional')
    // Should use spread operators for optional properties
    const spreadCount = (result.match(/\.\.\./g) || []).length
    expect(spreadCount).toBeGreaterThan(0)
  })

  it('optimization: handles mixed required and optional with fast-path', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        id: { type: 'number' },
        name: { type: 'string' },
        email: { type: 'string' },
      },
      required: ['id', 'name'],
    }

    const result = generateParserFunction(schema, 'User')

    // Should cache all variables for fast-path
    expect(result).toContain('const _id')
    expect(result).toContain('const _name')
    expect(result).toContain('const _email')
    // Should have fast-path check
    expect(result).toContain('return { ...input } as User')
    // Fast-path should check required fields and optional fields
    expect(result).toContain('typeof _id === "number"')
    expect(result).toContain('typeof _name === "string"')
    expect(result).toContain('_email === undefined || typeof _email === "string"')
  })

  it('optimization: selective caching based on property complexity', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        // Simple property - could be inlined if no fast-path
        simple: { type: 'string' },
        // Complex property - should be cached
        complex: {
          type: 'string',
          pattern: '^[A-Z]',
          minLength: 5,
          maxLength: 100,
        },
      },
    }

    const result = generateParserFunction(schema, 'Mixed')

    // Both should be cached because fast-path exists
    expect(result).toContain('const _simple')
    expect(result).toContain('const _complex')
  })

  it('generates parser for product schema with required fields, minimum constraint, boolean, and array', () => {
    const schema: JSONSchema = {
      description: 'A product available for purchase in the catalog.',
      type: 'object',
      properties: {
        id: { description: 'Unique product identifier (UUID).', type: 'string' },
        name: { description: 'Display name shown to customers.', type: 'string' },
        price: { description: 'Unit price in USD cents (must be non-negative).', type: 'number', minimum: 0 },
        inStock: { description: 'Whether the product is currently available for purchase.', type: 'boolean' },
        tags: {
          description: 'Searchable labels associated with the product.',
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['id', 'name', 'price'],
    }

    const result = generateParserFunction(schema, 'Product')

    expect(result).toBe(
      `export const parseProduct = (input: unknown): Product => {
  if (!isObject(input)) return {
        id: "",
        name: "",
        price: 0,
      };
  const _id = input["id"];
  const _name = input["name"];
  const _price = input["price"];
  const _inStock = input["inStock"];
  const _tags = input["tags"];
  if (typeof _id === "string" && typeof _name === "string" && typeof _price === "number" && _price >= 0 && (_inStock === undefined || typeof _inStock === "boolean") && (_tags === undefined || Array.isArray(_tags) && _tags.every((_it: unknown) => typeof _it === "string"))) return { ...input } as Product;
  const out: Record<string, unknown> = {
    ...input,
    id: typeof _id === "string" ? _id : (_id !== undefined ? String(_id) : ""),
    name: typeof _name === "string" ? _name : (_name !== undefined ? String(_name) : ""),
    price: typeof _price === "number" && _price >= 0 ? _price : (_price !== undefined ? ((_n) => Number.isFinite(_n) && _n >= 0 ? _n : 0)(Number(_price)) : 0),
  };
  if (_inStock !== undefined) out["inStock"] = typeof _inStock === "boolean" ? _inStock : ((_b) => _b === "true" || _b === "yes" || _b === "y" || _b === "on" || _b === "1" || _b === 1 || _b === true ? true : _b === "false" || _b === "no" || _b === "n" || _b === "off" || _b === "0" || _b === "" || _b === 0 || _b === false ? false : false)(typeof _inStock === "string" ? _inStock.trim().toLowerCase() : _inStock);
  if (_tags !== undefined) out["tags"] = (Array.isArray(_tags) ? (_tags as unknown[]).map((_it) => typeof _it === "string" ? _it : String(_it)) : []);
  return out as unknown as Product;
}`,
    )
  })

  it('generates parser for pagination params with integer minimum/maximum constraints', () => {
    const schema: JSONSchema = {
      description: 'Query parameters for paginated list endpoints.',
      type: 'object',
      properties: {
        page: { description: 'The 1-based page number to retrieve.', type: 'integer', minimum: 1 },
        perPage: { description: 'Number of items per page.', type: 'integer', minimum: 1, maximum: 100 },
        search: { description: 'Optional full-text search query.', type: 'string' },
      },
    }

    const result = generateParserFunction(schema, 'PageParams')

    expect(result).toBe(
      `export const parsePageParams = (input: unknown): PageParams => {
  if (!isObject(input)) return {} as PageParams;
  const _page = input["page"];
  const _perPage = input["perPage"];
  const _search = input["search"];
  if ((_page === undefined || typeof _page === "number" && Number.isInteger(_page) && _page >= 1) && (_perPage === undefined || typeof _perPage === "number" && Number.isInteger(_perPage) && _perPage >= 1 && _perPage <= 100) && (_search === undefined || typeof _search === "string")) return { ...input } as PageParams;
  const out: Record<string, unknown> = {
    ...input,
  };
  if (_page !== undefined) out["page"] = typeof _page === "number" && Number.isInteger(_page) && _page >= 1 ? _page : ((_n) => Number.isInteger(_n) && _n >= 1 ? _n : 1)(Number(_page));
  if (_perPage !== undefined) out["perPage"] = typeof _perPage === "number" && Number.isInteger(_perPage) && _perPage >= 1 && _perPage <= 100 ? _perPage : ((_n) => Number.isInteger(_n) && _n >= 1 && _n <= 100 ? _n : 1)(Number(_perPage));
  if (_search !== undefined) out["search"] = typeof _search === "string" ? _search : String(_search);
  return out as unknown as PageParams;
}`,
    )
  })

  it('generates parser for string enum schema', () => {
    const schema: JSONSchema = {
      description: 'One of the supported theme colors.',
      type: 'string',
      enum: ['red', 'green', 'blue', 'yellow', 'purple'],
    }

    const result = generateParserFunction(schema, 'ThemeColor')

    // A non-member must coerce to a valid member (the first), not pass through —
    // the generated type is the literal union, so any other string is not a
    // `ThemeColor`.
    expect(result).toBe(
      'export const parseThemeColor = (input: unknown): ThemeColor => (input === "red" || input === "green" || input === "blue" || input === "yellow" || input === "purple") ? input as ThemeColor : "red" as ThemeColor;',
    )
  })

  // `[…].includes(input)` compares by reference, so an object or array member
  // was never found and valid input came back as the first member.
  it('keeps a structural root enum member rather than replacing it', () => {
    const parse = evalGenerated<(input: unknown) => unknown>(
      generateParserFunction({ enum: [1, [1], { a: 1 }] } as JSONSchema, 'T'),
      'parseT',
    )
    expect(parse([1])).toEqual([1])
    expect(parse({ a: 1 })).toEqual({ a: 1 })
    expect(parse({ a: 2 })).toBe(1)
    expect(parse([1, 2])).toBe(1)
  })

  it('generates parser for geo coordinate with min/max on required and optional number fields', () => {
    const schema: JSONSchema = {
      description: 'A geographic coordinate pair.',
      type: 'object',
      properties: {
        latitude: { description: 'Degrees latitude, from -90 to 90.', type: 'number', minimum: -90, maximum: 90 },
        longitude: { description: 'Degrees longitude, from -180 to 180.', type: 'number', minimum: -180, maximum: 180 },
        altitude: { description: 'Elevation in metres above sea level.', type: 'number' },
        label: { description: 'Human-readable name for this location.', type: 'string' },
      },
      required: ['latitude', 'longitude'],
    }

    const result = generateParserFunction(schema, 'GeoCoordinate')

    expect(result).toBe(
      `export const parseGeoCoordinate = (input: unknown): GeoCoordinate => {
  if (!isObject(input)) return {
        latitude: 0,
        longitude: 0,
      };
  const _latitude = input["latitude"];
  const _longitude = input["longitude"];
  const _altitude = input["altitude"];
  const _label = input["label"];
  if (typeof _latitude === "number" && _latitude >= -90 && _latitude <= 90 && typeof _longitude === "number" && _longitude >= -180 && _longitude <= 180 && (_altitude === undefined || typeof _altitude === "number") && (_label === undefined || typeof _label === "string")) return { ...input } as GeoCoordinate;
  const out: Record<string, unknown> = {
    ...input,
    latitude: typeof _latitude === "number" && _latitude >= -90 && _latitude <= 90 ? _latitude : (_latitude !== undefined ? ((_n) => Number.isFinite(_n) && _n >= -90 && _n <= 90 ? _n : 0)(Number(_latitude)) : 0),
    longitude: typeof _longitude === "number" && _longitude >= -180 && _longitude <= 180 ? _longitude : (_longitude !== undefined ? ((_n) => Number.isFinite(_n) && _n >= -180 && _n <= 180 ? _n : 0)(Number(_longitude)) : 0),
  };
  if (_altitude !== undefined) out["altitude"] = typeof _altitude === "number" ? _altitude : (Number.isFinite(Number(_altitude)) ? Number(_altitude) : 0);
  if (_label !== undefined) out["label"] = typeof _label === "string" ? _label : String(_label);
  return out as unknown as GeoCoordinate;
}`,
    )
  })

  describe('logWarnings option', () => {
    it('emits a console.warn loop for unknown properties when logWarnings is true', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'number' },
        },
        required: ['name'],
      }

      const result = generateParserFunction(schema, 'User', { logWarnings: true })
      expect(result).toBe(
        `export const parseUser = (input: unknown): User => {
  if (!isObject(input)) return {
        name: "",
      };
  const _name = input["name"];
  const _age = input["age"];
  for (const _k in input) {
    if ((_k !== "name" && _k !== "age")) {
      console.warn(\`[User] Unknown property "\${_k}"\`);
    }
  }
  if (typeof _name === "string" && (_age === undefined || typeof _age === "number")) return { ...input } as User;
  const out: Record<string, unknown> = {
    ...input,
    name: typeof _name === "string" ? _name : (_name !== undefined ? String(_name) : ""),
  };
  if (_age !== undefined) out["age"] = typeof _age === "number" ? _age : (Number.isFinite(Number(_age)) ? Number(_age) : 0);
  return out as unknown as User;
}`,
      )
    })

    it('does not emit a console.warn loop when logWarnings is false', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          name: { type: 'string' },
        },
      }

      const result = generateParserFunction(schema, 'User', { logWarnings: false })
      expect(result).not.toContain('console.warn')
      expect(result).not.toContain('_knownKeys')
    })

    it('does not emit a console.warn loop when logWarnings is not set', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          name: { type: 'string' },
        },
      }

      const result = generateParserFunction(schema, 'User')
      expect(result).not.toContain('console.warn')
    })
  })

  describe('strict option', () => {
    it('throws on non-object input for object schemas', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain(
        'if (!isObject(input)) throw new Error("[User] expected object, got " + (input === null ? "null" : typeof input))',
      )
      // A strict parser never falls back to a default: the object check is an
      // assertion function so the fast path carries neither a throw nor a
      // template literal.
      expect(result).not.toContain('if (!isObject(input)) return {')
      expect(result).toContain('_assertUserObject(input);')
    })

    it('throws on missing required property', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain('if (!("name" in input)) throw new Error("[User] missing required property \'name\'")')
    })

    it('throws on wrong primitive type for required property', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain(
        'if (typeof input["name"] !== "string") throw new Error("[User] field \'name\' expected string, got " + (typeof input["name"]))',
      )
    })

    it('only throws on wrong type for optional property when provided', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { age: { type: 'number' } },
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain(
        'if (input["age"] !== undefined && (typeof input["age"] !== "number")) throw new Error("[User] field \'age\' expected number, got " + (typeof input["age"]))',
      )
    })

    it('throws on enum mismatch', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { role: { enum: ['admin', 'user'] } },
        required: ['role'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain('must be one of: \\"admin\\", \\"user\\"')
    })

    it('throws on pattern mismatch for strings', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { code: { type: 'string', pattern: '^[A-Z]+$' } },
        required: ['code'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain('must match pattern ^[A-Z]+$')
    })

    it('throws on minLength / maxLength violations', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { name: { type: 'string', minLength: 1, maxLength: 10 } },
        required: ['name'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain('must have at least 1 characters')
      expect(result).toContain('must have at most 10 characters')
    })

    it('throws on minimum / maximum / multipleOf violations', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { age: { type: 'number', minimum: 0, maximum: 120, multipleOf: 1 } },
        required: ['age'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true })
      expect(result).toContain('must be >= 0')
      expect(result).toContain('must be <= 120')
      expect(result).toContain('must be a multiple of 1')
    })

    it('throws on minItems / maxItems / uniqueItems violations', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { tags: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 5, uniqueItems: true } },
        required: ['tags'],
      }
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(schema, 'Doc', { strict: true }),
        'parseDoc',
      )
      expect(parse({ tags: ['a', 'b'] })).toEqual({ tags: ['a', 'b'] })
      // Previously these array constraints were silently unenforced even in strict mode.
      expect(() => parse({ tags: [] })).toThrow(/at least 1 items/)
      expect(() => parse({ tags: ['a', 'b', 'c', 'd', 'e', 'f'] })).toThrow(/at most 5 items/)
      expect(() => parse({ tags: ['a', 'a'] })).toThrow(/NOT have duplicate items/)
    })

    it('does not generate strict assertions for $ref properties (delegated to nested parser)', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { contact: { $ref: '#/$defs/contact' } },
        required: ['contact'],
      }
      const result = generateParserFunction(schema, 'User', { strict: true, useRefImports: true })
      // The missing-required check is still emitted, but no inline type check.
      expect(result).toContain("missing required property 'contact'")
      expect(result).not.toContain("field 'contact' expected")
    })

    it('throws on wrong type for non-object scalar schemas', () => {
      const schema: JSONSchema = { type: 'string' }
      const result = generateParserFunction(schema, 'Name', { strict: true })
      expect(result).toContain(
        'if (typeof input !== "string") throw new Error("[Name] expected string, got " + (input === null ? "null" : typeof input))',
      )
      expect(result).toContain('return input as Name;')
    })

    it('throws on non-object input for empty object schemas', () => {
      const schema: JSONSchema = { type: 'object' }
      const result = generateParserFunction(schema, 'Any', { strict: true })
      expect(result).toContain('if (!isObject(input)) throw new Error')
      expect(result).toContain('return { ...input } as Any;')
    })

    it('preserves existing safe behavior when strict is not set', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
      }
      const result = generateParserFunction(schema, 'User')
      expect(result).not.toContain('throw new Error')
      expect(result).toContain('if (!isObject(input)) return')
    })

    it('does not allow schema-controlled names or enum values to inject code', () => {
      // Property names and enum values are attacker-controlled; a naive template
      // would let these break out of the emitted string literals and run code.
      const marker = '__mjst_pwned__'
      const payloadKey = `evil"]; (globalThis)["${marker}"] = true; //`
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          [payloadKey]: { enum: ['`+ ((globalThis)["' + marker + '"] = true) +`', "it's"] },
        },
        required: [payloadKey],
      }

      // evalGenerated transpiles the output — a broken/injected literal would throw here.
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(schema, 'Pwn', { strict: true }),
        'parsePwn',
      )
      // Trigger the required + enum error paths where the payload text lives.
      expect(() => parse({})).toThrow()
      expect(() => parse({ [payloadKey]: 'nope' })).toThrow()

      // The payload was treated as inert string data, never executed.
      expect((globalThis as Record<string, unknown>)[marker]).toBeUndefined()
    })
  })

  describe('inline nested objects', () => {
    const nestedSchema: JSONSchema = {
      type: 'object',
      properties: {
        a: { type: 'number' },
        nested: {
          type: 'object',
          properties: { foo: { type: 'string' } },
          required: ['foo'],
        },
      },
      required: ['a', 'nested'],
    }

    it('emits a private sub-parser and shape predicate for an inline nested object', () => {
      const result = generateParserFunction(nestedSchema, 'Demo')

      expect(result).toContain('type Demo_Nested = NonNullable<Demo>["nested"];')
      expect(result).toContain('const parseDemo_Nested = (input: unknown): Demo_Nested =>')
      expect(result).toContain('const validateDemo_NestedShape = (input: unknown): boolean =>')
      // Private helpers stay private — only the root parser is exported.
      expect(result).not.toContain('export const parseDemo_Nested')
      expect(result).toContain('nested: parseDemo_Nested(_nested),')
    })

    it('coerces the fields of an inline nested object', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(nestedSchema, 'Demo'),
        'parseDemo',
      )

      expect(parse({ a: 1, nested: { foo: 'x' } })).toEqual({ a: 1, nested: { foo: 'x' } })
      // Previously the nested object passed through unchecked; now its fields
      // are coerced like any top-level property.
      expect(parse({ a: 1, nested: { foo: 42 } })).toEqual({ a: 1, nested: { foo: '42' } })
    })

    it('throws on invalid inline nested fields in strict mode', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(nestedSchema, 'Demo', { strict: true }),
        'parseDemo',
      )

      expect(() => parse({ a: 1, nested: { foo: 42 } })).toThrow(
        "[Demo_Nested] field 'foo' expected string, got number",
      )
      expect(() => parse({ a: 1, nested: {} })).toThrow("[Demo_Nested] missing required property 'foo'")
    })

    it('parses inline objects nested more than one level deep', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          outer: {
            type: 'object',
            properties: {
              inner: {
                type: 'object',
                properties: { leaf: { type: 'boolean' } },
                required: ['leaf'],
              },
            },
            required: ['inner'],
          },
        },
        required: ['outer'],
      }
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(schema, 'Tree', { strict: true }),
        'parseTree',
      )

      expect(parse({ outer: { inner: { leaf: true } } })).toEqual({ outer: { inner: { leaf: true } } })
      expect(() => parse({ outer: { inner: { leaf: 'no' } } })).toThrow(
        "[Tree_Outer_Inner] field 'leaf' expected boolean, got string",
      )
    })

    it('falls back to deep defaults for required inline nested objects', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(nestedSchema, 'Demo'),
        'parseDemo',
      )

      expect(parse(null)).toEqual({ a: 0, nested: { foo: '' } })
    })
  })

  describe('inline object array items', () => {
    const stepsSchema: JSONSchema = {
      type: 'object',
      properties: {
        steps: {
          type: 'array',
          items: {
            type: 'object',
            properties: { kind: { type: 'string', enum: ['assume', 'derive'] }, note: { type: 'string' } },
            required: ['kind'],
          },
        },
      },
      required: ['steps'],
    }

    it('emits a private item sub-parser and shape predicate for inline object items', () => {
      const result = generateParserFunction(stepsSchema, 'Plan')

      expect(result).toContain('type Plan_StepsItem = NonNullable<NonNullable<Plan>["steps"]>[number];')
      expect(result).toContain('const parsePlan_StepsItem = (input: unknown): Plan_StepsItem =>')
      expect(result).toContain('const validatePlan_StepsItemShape = (input: unknown): boolean =>')
      // Private helpers stay private — only the root parser is exported.
      expect(result).not.toContain('export const parsePlan_StepsItem')
      // Every element runs through the item sub-parser on the build path, and
      // the fast path proves every element via the private loop helper (a
      // hand-rolled loop over the item predicate, cheaper than .every()).
      expect(result).toContain('steps: validateArray(_steps, parsePlan_StepsItem),')
      expect(result).toContain('const _everyPlan_StepsItem = (arr: readonly unknown[]): boolean =>')
      expect(result).toContain('_everyPlan_StepsItem(_steps)')
    })

    it('exported shape validator proves every element via the private item predicate', () => {
      const validator = generateShapeValidator(stepsSchema, 'Plan', false)

      expect(validator).toContain('_everyPlan_StepsItem(input["steps"])')
    })

    it('coerces an invalid nested enum value inside array items in lax mode', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(generateParserFunction(stepsSchema, 'Plan'), 'parsePlan')

      // Valid elements pass through untouched.
      expect(parse({ steps: [{ kind: 'assume' }, { kind: 'derive', note: 'n' }] })).toEqual({
        steps: [{ kind: 'assume' }, { kind: 'derive', note: 'n' }],
      })
      // A non-member becomes a member of the enum instead of leaking through.
      expect(parse({ steps: [{ kind: 'nonsense' }] })).toEqual({ steps: [{ kind: 'assume' }] })
      // A non-object element is repaired to a valid instance.
      expect(parse({ steps: [42] })).toEqual({ steps: [{ kind: 'assume' }] })
    })

    it('throws on invalid values inside array items in strict mode', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(stepsSchema, 'Plan', { strict: true }),
        'parsePlan',
      )

      expect(parse({ steps: [{ kind: 'derive' }] })).toEqual({ steps: [{ kind: 'derive' }] })
      expect(() => parse({ steps: [{ kind: 'nonsense' }] })).toThrow("[Plan_StepsItem] field 'kind' must be one of")
      expect(() => parse({ steps: [{ kind: 'assume', note: 5 }] })).toThrow(
        "[Plan_StepsItem] field 'note' expected string, got number",
      )
      expect(() => parse({ steps: [{}] })).toThrow("[Plan_StepsItem] missing required property 'kind'")
    })

    // Regression pin from the strict differential fuzzer: `wrongTypeCondition`
    // had no `null` case, so a null-typed property was never enforced on the
    // assertion path — a non-null value sailed through strict mode.
    it('enforces null-typed properties in strict mode', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(
          {
            type: 'object',
            properties: { gone: { type: 'null' }, name: { type: 'string' } },
            required: ['gone'],
          },
          'Tombstone',
          { strict: true },
        ),
        'parseTombstone',
      )

      expect(parse({ gone: null })).toEqual({ gone: null })
      expect(() => parse({ gone: false })).toThrow("[Tombstone] field 'gone' expected null, got boolean")
      expect(() => parse({ gone: null, name: 42 })).toThrow("[Tombstone] field 'name' expected string, got number")
    })

    // A stripping item parser builds every element from the declared properties
    // rather than proving the element carries no extra and handing it back: the
    // proof (a key walk or an own-key count) costs more than the literal it
    // saves. The result therefore never aliases the caller's element.
    it('rebuilds array elements in strip mode instead of aliasing them', () => {
      const parse = evalGenerated<(input: unknown) => { steps: Record<string, unknown>[] }>(
        generateParserFunction(stepsSchema, 'Plan', { strict: true, stripUnknown: true }),
        'parsePlan',
      )

      const clean = { kind: 'assume' }
      const result = parse({ steps: [clean], junk: 1 })
      expect(result).toEqual({ steps: [{ kind: 'assume' }] })
      expect(result.steps[0]).not.toBe(clean)

      const dirty = parse({ steps: [{ kind: 'derive', extra: 2 }] })
      expect(dirty.steps[0]).toEqual({ kind: 'derive' })
    })

    it('omits an absent optional array and still parses a present one', () => {
      const optionalSchema: JSONSchema = {
        type: 'object',
        properties: {
          steps: (stepsSchema as { properties: Record<string, JSONSchema> }).properties['steps'] as JSONSchema,
        },
      }
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(optionalSchema, 'Plan'),
        'parsePlan',
      )

      expect(parse({})).toEqual({})
      expect(parse({ steps: [{ kind: 'zzz' }] })).toEqual({ steps: [{ kind: 'assume' }] })
    })

    it('delegates $ref properties nested inside array items to imported parsers', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          steps: {
            type: 'array',
            items: {
              type: 'object',
              properties: { who: { $ref: '#/$defs/person' } },
              required: ['who'],
            },
          },
        },
        required: ['steps'],
      }
      const result = generateParserFunction(schema, 'Plan', { useRefImports: true })

      expect(result).toContain('who: parsePerson(_who),')
      expect(result).toContain('validatePersonShape(input["who"])')
    })

    it('parses a root-level array of inline objects in both modes', () => {
      const rootArray: JSONSchema = {
        type: 'array',
        items: { type: 'object', properties: { kind: { enum: ['a', 'b'] } }, required: ['kind'] },
      }

      const lax = evalGenerated<(input: unknown) => unknown>(generateParserFunction(rootArray, 'Steps'), 'parseSteps')
      expect(lax([{ kind: 'b' }, { kind: 'z' }])).toEqual([{ kind: 'b' }, { kind: 'a' }])
      expect(lax('nope')).toEqual([])

      const strict = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(rootArray, 'Steps', { strict: true }),
        'parseSteps',
      )
      expect(strict([{ kind: 'a' }])).toEqual([{ kind: 'a' }])
      expect(() => strict('nope')).toThrow('[Steps] expected array')
      expect(() => strict([{ kind: 'z' }])).toThrow("[Steps_Item] field 'kind' must be one of")
    })

    // Review pin: a bare `then`/`else` keyword makes generateShapeValidator emit
    // the `=> false` stub, so such item schemas must never enter the inline
    // machinery — a stubbed item predicate wired into a trusted validator made
    // strict unions reject valid input.
    it('excludes then/else-carrying item schemas from the inline machinery', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          list: {
            type: 'array',
            items: {
              type: 'object',
              properties: { x: { type: 'string' } },
              then: { required: ['x'] },
            },
          },
        },
        required: ['list'],
      }

      const parser = generateParserFunction(schema, 'Plan', { strict: true })
      const validator = generateShapeValidator(schema, 'Plan', false)

      // No sub-machinery: the items fall back to the historical pass-through,
      // and the exported validator keeps a real (shallow, sound) array check.
      expect(parser).not.toContain('_every')
      expect(parser).not.toContain('Item')
      expect(validator).not.toContain('_every')
      expect(validator).toContain('Array.isArray(input["list"])')
      expect(validator).not.toContain('=> false')

      const validate = evalGenerated<(input: unknown) => boolean>(validator, 'validatePlanShape')
      expect(validate({ list: [{ x: 'hi' }] })).toBe(true)
    })

    // Review pin: sub-type names synthesized in *different* subtrees used to
    // collide (both `a`.`b`→items and `aB`.`item` derived OrderABItem), emitting
    // duplicate const declarations that fail to compile. The `_` level
    // separator makes that structurally impossible; compiling and parsing is
    // the assertion.
    it('never collides sub-type names across sibling subtrees', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          a: {
            type: 'object',
            properties: {
              b: {
                type: 'array',
                items: { type: 'object', properties: { v: { type: 'string' } }, required: ['v'] },
              },
            },
            required: ['b'],
          },
          aB: {
            type: 'object',
            properties: {
              item: { type: 'object', properties: { w: { type: 'string' } }, required: ['w'] },
            },
            required: ['item'],
          },
        },
        required: ['a', 'aB'],
      }

      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(schema, 'Order', { strict: true }),
        'parseOrder',
      )

      const input = { a: { b: [{ v: 'x' }] }, aB: { item: { w: 'y' } } }
      expect(parse(input)).toEqual(input)
      expect(() => parse({ a: { b: [{ v: 1 }] }, aB: { item: { w: 'y' } } })).toThrow("field 'v' expected string")
    })

    // Review pin: exported root-array parsers must never alias the caller's
    // array — validateArray identity-returns clean input, so the parser copies
    // exactly when that happens.
    it('exported root-array parsers never return the input array by reference', () => {
      const rootArray: JSONSchema = {
        type: 'array',
        items: {
          type: 'object',
          properties: { v: { type: 'string' } },
          required: ['v'],
          additionalProperties: false,
        },
      }

      for (const options of [{ strict: true }, { strict: true, stripUnknown: true }, {}]) {
        const parse = evalGenerated<(input: unknown) => unknown[]>(
          generateParserFunction(rootArray, 'List', options),
          'parseList',
        )
        const input = [{ v: 'a' }, { v: 'b' }]
        const result = parse(input)
        expect(result).toEqual(input)
        expect(result).not.toBe(input)
      }
    })

    // Element identity follows what the item parser had to prove. A rejecting
    // one (strict + additionalProperties: false) proves the element carries no
    // undeclared key before it returns, so handing it back by reference is
    // free. A stripping one — coerce mode, where an extra is dropped rather
    // than thrown — has no such proof to reuse and builds a fresh literal.
    it('shares clean array elements only when the item parser rejects extras', () => {
      const rootArray: JSONSchema = {
        type: 'array',
        items: {
          type: 'object',
          properties: { v: { type: 'string' } },
          required: ['v'],
          additionalProperties: false,
        },
      }

      const rejecting = evalGenerated<(input: unknown) => unknown[]>(
        generateParserFunction(rootArray, 'List', { strict: true }),
        'parseList',
      )
      const stripping = evalGenerated<(input: unknown) => unknown[]>(
        generateParserFunction(rootArray, 'List', {}),
        'parseList',
      )

      const input = [{ v: 'a' }, { v: 'b' }]
      expect(rejecting(input)[0]).toBe(input[0])
      expect(stripping(input)[0]).not.toBe(input[0])
      expect(stripping(input)).toEqual(input)
    })

    // Review pin: the own-key-count fast path is prototype-guarded — an input
    // whose declared properties are satisfied through a crafted prototype (own
    // count still matching) must take the slow path and throw on its own
    // undeclared key, exactly as the previous for..in walk did.
    it('strict mode still rejects inputs that smuggle declared keys via the prototype', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { kind: { enum: ['manual', 'auto'] }, n: { type: 'number' } },
        required: ['kind', 'n'],
        additionalProperties: false,
      }

      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(schema, 'Step', { strict: true }),
        'parseStep',
      )
      const validator = generateShapeValidator(schema, 'Step', false)
      const validate = evalGenerated<(input: unknown) => boolean>(validator, 'validateStepShape')

      // Plain objects keep the fast path.
      expect(parse({ kind: 'manual', n: 1 })).toEqual({ kind: 'manual', n: 1 })
      expect(validate({ kind: 'manual', n: 1 })).toBe(true)

      // kind lives on the prototype; own keys are {n, evil} — count matches N.
      const smuggled = Object.assign(Object.create({ kind: 'manual' }), { n: 1, evil: 2 })
      expect(() => parse(smuggled)).toThrow('unknown property "evil"')
      expect(validate(smuggled)).toBe(false)
    })

    // Under `count-enumerable` the no-extras term is a `for…in` key count, so it
    // sees *inherited* enumerable keys — exactly the keys the cold path's
    // `for…in` rejection has always walked, which is what lets the count drop
    // the prototype guard an own-key count needs. Pinned here in both directions
    // against an object whose prototype carries an enumerable property, since
    // those are the inputs an own-key reading and a `for…in` reading disagree on.
    it('counts inherited enumerable keys the way the cold path walks them under count-enumerable', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { a: { type: 'number' }, b: { type: 'number' } },
        required: ['a', 'b'],
        additionalProperties: false,
      }

      const source = generateParserFunction(schema, 'Pair', { strict: true, unknownKeys: 'count-enumerable' })
      expect(source).toContain(
        'let _keyCount = 0;\n    for (const _k in input) _keyCount++;\n    if (_keyCount === 2) return {',
      )
      expect(source).not.toContain('Object.getPrototypeOf')
      const parse = evalGenerated<(input: unknown) => unknown>(source, 'parsePair')
      const validatorSource = generateShapeValidator(
        schema,
        'Pair',
        false,
        '',
        true,
        false,
        undefined,
        'count-enumerable',
      )
      expect(validatorSource).toContain(
        'let _keyCount = 0;\n  for (const _k in input) _keyCount++;\n  return _keyCount === 2;',
      )
      const validate = evalGenerated<(input: unknown) => boolean>(validatorSource, 'validatePairShape')

      expect(parse({ a: 1, b: 2 })).toEqual({ a: 1, b: 2 })
      expect(validate({ a: 1, b: 2 })).toBe(true)

      // Own keys are exactly {a, b}; the prototype adds an enumerable `extra`.
      // The count comes out at 3 (a polluted `Object.prototype` reads the same
      // way), so the fast path declines and the cold for..in rejection reports
      // the extra — the safe direction.
      const withInheritedExtra = Object.assign(Object.create({ extra: 3 }), { a: 1, b: 2 })
      expect(() => parse(withInheritedExtra)).toThrow('unknown property "extra"')
      expect(validate(withInheritedExtra)).toBe(false)

      // When the inherited enumerable key is a *declared* one the count is
      // exact, and the value is read through the prototype — as the cold path,
      // whose presence test is `in`, always read it. The literal is built from
      // those reads, so the result is a plain object either way.
      const withInheritedDeclared = Object.assign(Object.create({ a: 1 }), { b: 2 })
      const parsed = parse(withInheritedDeclared)
      expect(parsed).toEqual({ a: 1, b: 2 })
      expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype)
      expect(validate(withInheritedDeclared)).toBe(true)
    })

    // The default counts *own* keys with `Object.keys`, and that count is only
    // sound behind a prototype guard: an inherited declared key would otherwise
    // let an own extra keep the count at N. A non-plain object therefore takes
    // the cold path under this strategy, and the cold path — `in` for presence,
    // `for…in` for extras — gives the same verdict the `for…in` count gives.
    it('guards the Object.keys count with the prototype under count-keys', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { a: { type: 'number' }, b: { type: 'number' } },
        required: ['a', 'b'],
        additionalProperties: false,
      }

      const source = generateParserFunction(schema, 'Pair', { strict: true })
      expect(source).toContain(
        '&& Object.getPrototypeOf(input) === Object.prototype && Object.keys(input).length === 2) return {',
      )
      expect(source).not.toContain('_keyCount')
      const validatorSource = generateShapeValidator(schema, 'Pair', false)
      expect(validatorSource).toContain(
        '    && Object.getPrototypeOf(input) === Object.prototype && Object.keys(input).length === 2;\n};',
      )
      const parse = evalGenerated<(input: unknown) => unknown>(source, 'parsePair')
      const validate = evalGenerated<(input: unknown) => boolean>(validatorSource, 'validatePairShape')

      expect(parse({ a: 1, b: 2 })).toEqual({ a: 1, b: 2 })
      expect(validate({ a: 1, b: 2 })).toBe(true)

      // Own keys are exactly {a, b}, but the prototype is not Object.prototype:
      // the fast path declines, and the cold `for…in` rejection names the extra.
      const withInheritedExtra = Object.assign(Object.create({ extra: 3 }), { a: 1, b: 2 })
      expect(() => parse(withInheritedExtra)).toThrow('unknown property "extra"')
      expect(validate(withInheritedExtra)).toBe(false)

      // The shape predicate says "not already in shape" for any non-plain
      // object; the parser still accepts it through the cold path, as before.
      const withInheritedDeclared = Object.assign(Object.create({ a: 1 }), { b: 2 })
      expect(parse(withInheritedDeclared)).toEqual({ a: 1, b: 2 })
      expect(validate(withInheritedDeclared)).toBe(false)
    })

    it('walks the keys instead of counting when a closed object has an optional property', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { id: { type: 'number' }, tag: { type: 'string' } },
        required: ['id'],
        additionalProperties: false,
      }

      const source = generateParserFunction(schema, 'Tagged', { strict: true })
      // The typed chain proves nothing about `tag`'s presence, so a count would
      // let `{ id, extra }` through: the per-key walk guards the fast path.
      expect(source).toContain('_hasOnlyKnownKeysTagged(input)) {')
      expect(source).not.toContain('_keyCount')
      const validatorSource = generateShapeValidator(schema, 'Tagged', false)
      expect(validatorSource).toContain('if (!_hasOnlyKnownKeysTagged(input)) return false;')
      expect(validatorSource).not.toContain('_keyCount')

      const parse = evalGenerated<(input: unknown) => unknown>(
        `${source}\n${validatorSource}`
          .replace(/export const/g, 'const')
          .replace('const parseTagged', 'export const parseTagged'),
        'parseTagged',
      )
      expect(parse({ id: 1 })).toEqual({ id: 1 })
      expect(parse({ id: 1, tag: 'a' })).toEqual({ id: 1, tag: 'a' })
      expect(() => parse({ id: 1, extra: 'x' })).toThrow('unknown property "extra"')
      expect(() => parse({ id: 1, tag: 'a', extra: 'x' })).toThrow('unknown property "extra"')
    })

    // A call to the nested shape predicate was the one thing left on the strict
    // fast path that JavaScriptCore would not see through — with it the strict
    // parse under the moltar harness sat at ~45M ops/s on Bun 1.4, with the same
    // checks spelled out it reaches the harness floor. The chain is the
    // predicate's own checks over the cached local, so the two cannot disagree.
    it('spells a nested object’s shape predicate out over the cached local on the fast path', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          id: { type: 'number' },
          nested: {
            type: 'object',
            properties: { foo: { type: 'string' }, num: { type: 'number', minimum: 3 } },
            required: ['foo', 'num'],
            additionalProperties: false,
          },
        },
        required: ['id', 'nested'],
        additionalProperties: false,
      }

      const source = generateParserFunction(schema, 'Doc', { strict: true })
      expect(source).toContain(
        'if (typeof _id === "number" && (typeof _nested === "object" && _nested !== null && !Array.isArray(_nested) && ' +
          'typeof (_nested as Record<string, any>)["foo"] === "string" && typeof (_nested as Record<string, any>)["num"] === "number" && (_nested as Record<string, any>)["num"] >= 3 && ' +
          'Object.getPrototypeOf(_nested) === Object.prototype && Object.keys(_nested).length === 2) && ' +
          'Object.getPrototypeOf(input) === Object.prototype && Object.keys(input).length === 2) return {',
      )
      expect(source).not.toContain('validateDoc_NestedShape(_nested)')
      // The predicate itself survives: the nested parser's own fast path and the
      // exported shape validator still call it.
      expect(source).toContain('if (validateDoc_NestedShape(input)) return input as Doc_Nested;')

      const parse = evalGenerated<(input: unknown) => unknown>(source, 'parseDoc')
      expect(parse({ id: 1, nested: { foo: 'a', num: 3 } })).toEqual({ id: 1, nested: { foo: 'a', num: 3 } })
      for (const [input, message] of [
        [{ id: 1, nested: { foo: 'a', num: 2 } }, "field 'num' must be >= 3"],
        [{ id: 1, nested: { foo: 'a', num: 3, extra: 1 } }, 'unknown property "extra"'],
        [{ id: 1, nested: { foo: 'a' } }, "missing required property 'num'"],
        [{ id: 1, nested: null }, "field 'nested' expected object"],
        [{ id: 1, nested: [] }, "field 'nested' expected object"],
        [{ id: 1, nested: { foo: 'a', num: 3 }, extra: 1 }, 'unknown property "extra"'],
      ] as const) {
        expect(() => parse(input), JSON.stringify(input)).toThrow(message)
      }
    })

    it('keeps the nested shape call where its predicate is not one expression', () => {
      const closed = (properties: Record<string, JSONSchema>, required: string[]): JSONSchema => ({
        type: 'object',
        properties: { nested: { type: 'object', properties, required, additionalProperties: false } },
        required: ['nested'],
        additionalProperties: false,
      })
      const call = 'validateDoc_NestedShape(_nested)'

      // A `for…in` count is statements, not a term of a chain.
      const enumerable = generateParserFunction(closed({ a: { type: 'number' } }, ['a']), 'Doc', {
        strict: true,
        unknownKeys: 'count-enumerable',
      })
      expect(enumerable).toContain(call)

      // An optional property means the per-key walk, which is a call either way.
      const walked = generateParserFunction(closed({ a: { type: 'number' }, b: { type: 'number' } }, ['a']), 'Doc', {
        strict: true,
      })
      expect(walked).toContain(call)

      // Wider than the inlining budget.
      const wide = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [`p${i}`, { type: 'number' as const }]))
      const tooWide = generateParserFunction(closed(wide, Object.keys(wide)), 'Doc', { strict: true })
      expect(tooWide).toContain(call)

      // The nested object's own nested object stays a call inside the chain.
      const deep = generateParserFunction(
        closed(
          {
            inner: {
              type: 'object',
              properties: { x: { type: 'number' } },
              required: ['x'],
              additionalProperties: false,
            },
          },
          ['inner'],
        ),
        'Doc',
        { strict: true },
      )
      expect(deep).not.toContain(call)
      expect(deep).toContain('validateDoc_Nested_InnerShape((_nested as Record<string, any>)["inner"])')
      const parse = evalGenerated<(input: unknown) => unknown>(deep, 'parseDoc')
      expect(parse({ nested: { inner: { x: 1 } } })).toEqual({ nested: { inner: { x: 1 } } })
      expect(() => parse({ nested: { inner: { x: 1, y: 2 } } })).toThrow('unknown property "y"')
    })

    it('counts only the closed object when it is nested inside an open one', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          meta: {
            type: 'object',
            properties: { a: { type: 'number' }, b: { type: 'number' } },
            required: ['a', 'b'],
            additionalProperties: false,
          },
        },
        required: ['meta'],
      }

      const source = generateParserFunction(schema, 'Outer', { strict: true })
      // One count, in the nested shape predicate; the open root has no term at
      // all and keeps its `{ ...input }` fast path.
      expect(source.split('Object.keys(input).length === 2').length - 1).toBe(1)
      expect(source).toContain('const validateOuter_MetaShape = (input: unknown): boolean => {')
      expect(source).toContain(
        '    && Object.getPrototypeOf(input) === Object.prototype && Object.keys(input).length === 2;\n};',
      )
      const enumerable = generateParserFunction(schema, 'Outer', { strict: true, unknownKeys: 'count-enumerable' })
      expect(enumerable.split('let _keyCount = 0;').length - 1).toBe(1)
      expect(enumerable).toContain('return _keyCount === 2;')

      const parse = evalGenerated<(input: unknown) => unknown>(source, 'parseOuter')
      expect(parse({ meta: { a: 1, b: 2 }, extra: true })).toEqual({ meta: { a: 1, b: 2 }, extra: true })
      expect(() => parse({ meta: { a: 1, b: 2, extra: true } })).toThrow('unknown property "extra"')
    })

    it('walks the keys of a closed object that declares no properties', () => {
      const schema: JSONSchema = { type: 'object', properties: {}, additionalProperties: false }

      const source = generateParserFunction(schema, 'Empty', { strict: true })
      // No declared key means no typed check to prove anything, so the presence
      // proof a count rests on is never made: every key is an unknown one.
      expect(source).not.toContain('_keyCount')
      expect(source).toContain('for (const _k in input) if (true) return false;')
      const parse = evalGenerated<(input: unknown) => unknown>(source, 'parseEmpty')
      expect(parse({})).toEqual({})
      expect(() => parse({ a: 1 })).toThrow('unknown property "a"')
    })

    // A nested sub-schema has exactly one caller by construction, so its fast
    // path is spelled out at that call site and the call kept for everything
    // else. Both branches must produce what the call produced.
    it('inlines the single-use nested fast path in a strict strip build', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          id: { type: 'string' },
          nested: {
            type: 'object',
            properties: { foo: { type: 'string' }, num: { type: 'number', minimum: 3 } },
            required: ['foo', 'num'],
          },
        },
        required: ['id', 'nested'],
      }

      const source = generateParserFunction(schema, 'Doc', { strict: true, stripUnknown: true })
      // Each nested field is read once, into a local the condition and the
      // literal share; the guard has already proven `_nested` is an object, so
      // the inlined condition carries no shape terms of its own.
      expect(source).toContain('const _nested_foo = (_nested as Record<string, any>)["foo"];')
      expect(source).toContain('const _nested_num = (_nested as Record<string, any>)["num"];')
      expect(source).toContain('? { foo: _nested_foo, num: _nested_num }')
      // The call survives for whatever the inlined condition rejects.
      expect(source).toContain(': parseDoc_Nested(_nested),')

      const parse = evalGenerated<(input: unknown) => { nested: Record<string, unknown> }>(source, 'parseDoc')

      // Inlined branch.
      expect(parse({ id: 'a', nested: { foo: 'b', num: 4 } })).toEqual({ id: 'a', nested: { foo: 'b', num: 4 } })
      // Call branch: extras stripped, and the sub-parser's own error survives.
      expect(parse({ id: 'a', nested: { foo: 'b', num: 4, junk: 1 } })).toEqual({
        id: 'a',
        nested: { foo: 'b', num: 4 },
      })
      expect(() => parse({ id: 'a', nested: { foo: 'b', num: 1 } })).toThrow("field 'num' must be >= 3")
      expect(() => parse({ id: 'a', nested: { foo: 1, num: 4 } })).toThrow("field 'foo' expected string")
      // An array reaches the sub-parser, which rejects it as a non-object.
      expect(() => parse({ id: 'a', nested: [] })).toThrow("field 'nested' expected object")
    })

    // A sub-parser that has to *reject* an undeclared key keeps its call: the
    // inlined literal would drop the key instead of throwing on it.
    it('leaves a rejecting nested parser as a call', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          nested: {
            type: 'object',
            properties: { foo: { type: 'string' } },
            required: ['foo'],
            additionalProperties: false,
          },
        },
        required: ['nested'],
      }

      const source = generateParserFunction(schema, 'Doc', { strict: true, stripUnknown: true })
      expect(source).toContain('nested: parseDoc_Nested(_nested),')
      expect(source).not.toContain('? {')

      const parse = evalGenerated<(input: unknown) => unknown>(source, 'parseDoc')
      expect(() => parse({ nested: { foo: 'a', junk: 1 } })).toThrow('unknown property "junk"')
    })

    // Coerce mode rebuilds each field rather than reading it, and
    // `--log-warnings` makes the sub-parser do work before its guard; neither
    // is reproducible from the caller.
    it('does not inline in coerce mode or under log warnings', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          nested: { type: 'object', properties: { foo: { type: 'string' } }, required: ['foo'] },
        },
        required: ['nested'],
      }

      expect(generateParserFunction(schema, 'Doc', { stripUnknown: true })).toContain(
        'nested: parseDoc_Nested(_nested),',
      )
      expect(generateParserFunction(schema, 'Doc', { strict: true, stripUnknown: true, logWarnings: true })).toContain(
        'nested: parseDoc_Nested(_nested),',
      )
    })

    // The expansion is one level deep by construction — a sub-schema with
    // nested objects of its own delegates those to further sub-parsers, so it
    // is never inlined and a deep schema cannot expand geometrically.
    it('keeps generated size bounded on a deep schema', () => {
      const nest = (depth: number): JSONSchema => {
        let node: JSONSchema = { type: 'object', properties: { leaf: { type: 'string' } }, required: ['leaf'] }
        for (let i = 0; i < depth; i++) {
          node = { type: 'object', properties: { child: node, tag: { type: 'string' } }, required: ['child', 'tag'] }
        }
        return node
      }

      const shallow = generateParserFunction(nest(8), 'Deep', { strict: true, stripUnknown: true })
      const deep = generateParserFunction(nest(16), 'Deep', { strict: true, stripUnknown: true })

      // Only the innermost object — the one with no nested object of its own —
      // is inlined, whatever the depth.
      expect(shallow.split('? {').length - 1).toBe(1)
      expect(deep.split('? {').length - 1).toBe(1)
      // Doubling the depth roughly doubles the output. An expansion that
      // recursed into already-inlined levels would square it instead.
      expect(deep.length).toBeLessThan(shallow.length * 2.5)
    })

    // Per-parser caps keep a wide schema from turning one parser into a wall of
    // conditional expressions.
    it('inlines at most a few nested fast paths per parser', () => {
      const child: JSONSchema = {
        type: 'object',
        properties: { foo: { type: 'string' }, num: { type: 'number' } },
        required: ['foo', 'num'],
      }
      const properties: Record<string, JSONSchema> = {}
      for (let i = 0; i < 10; i++) properties[`n${i}`] = child

      const source = generateParserFunction({ type: 'object', properties, required: Object.keys(properties) }, 'Wide', {
        strict: true,
        stripUnknown: true,
      })
      expect(source.split('? {').length - 1).toBe(4)
      expect(source.split(/: parseWide_N\d+\(/).length - 1).toBe(10)
    })

    // Issue: the strip build's fast path used to prove "no undeclared key" only
    // so it could hand the input straight back. Building the declared-property
    // literal is cheaper than that proof, so the proof is gone — and with it the
    // aliasing, at every level of the tree.
    it('strips extras at every level without aliasing the input in strip mode', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: {
          id: { type: 'string' },
          nested: {
            type: 'object',
            properties: { foo: { type: 'string' }, num: { type: 'number' } },
            required: ['foo', 'num'],
          },
        },
        required: ['id', 'nested'],
      }

      const source = generateParserFunction(schema, 'Doc', { strict: true, stripUnknown: true })
      // No no-extras term in either parser — neither the own-key count nor the
      // per-key walk — and neither hands the input back. (The shape predicates
      // the file also emits keep their own term; they answer a different
      // question, and callers read them.)
      const parsers = source.slice(source.indexOf('const parseDoc'))
      expect(parsers).not.toContain('_keyCount')
      expect(parsers).not.toContain('_hasOnlyKnownKeys')
      expect(parsers).not.toContain('return input as')

      const parse = evalGenerated<(input: unknown) => { id: string; nested: Record<string, unknown> }>(
        source,
        'parseDoc',
      )

      const clean = { id: 'a', nested: { foo: 'b', num: 1 } }
      const cleanResult = parse(clean)
      expect(cleanResult).toEqual(clean)
      expect(cleanResult).not.toBe(clean)
      expect(cleanResult.nested).not.toBe(clean.nested)

      const dirty = { id: 'a', junk: true, nested: { foo: 'b', num: 1, junk: true } }
      expect(parse(dirty)).toEqual(clean)
      expect(Object.keys(parse(dirty).nested)).toEqual(['foo', 'num'])
    })

    // Review pin: --log-warnings must behave identically for a root-level
    // array's item parser and for the same schema nested one level down.
    it('threads logWarnings into root-level array item parsers', () => {
      const rootArray: JSONSchema = {
        type: 'array',
        items: { type: 'object', properties: { v: { type: 'string' } }, required: ['v'] },
      }

      expect(generateParserFunction(rootArray, 'List', { logWarnings: true })).toContain('console.warn')
      expect(generateParserFunction(rootArray, 'List', { logWarnings: false })).not.toContain('console.warn')
    })

    it('delegates root-level $ref array items to the imported parser', () => {
      const schema: JSONSchema = { type: 'array', items: { $ref: '#/$defs/step' } }

      // Exported root-array parsers copy exactly when validateArray identity-
      // returns the input, so callers never alias the array they passed in.
      const lax = generateParserFunction(schema, 'Steps', { useRefImports: true })
      expect(lax).toContain('const _parsed = validateArray(input, parseStep);')
      expect(lax).toContain('return (_parsed === input ? [..._parsed] : _parsed) as Steps;')

      const strict = generateParserFunction(schema, 'Steps', { useRefImports: true, strict: true })
      expect(strict).toContain('[Steps] expected array')
      expect(strict).toContain('return (_parsed === input ? [..._parsed] : _parsed) as Steps;')
    })
  })

  describe('additionalProperties: false', () => {
    const strictKeysSchema: JSONSchema = {
      type: 'object',
      properties: {
        a: { type: 'number' },
        nested: {
          type: 'object',
          properties: { foo: { type: 'string' } },
          required: ['foo'],
          additionalProperties: false,
        },
      },
      required: ['a', 'nested'],
      additionalProperties: false,
    }

    it('strips undeclared keys at every level', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(strictKeysSchema, 'Demo'),
        'parseDemo',
      )

      expect(parse({ a: 1, nested: { foo: 'x', evil: 2 }, evil: true })).toEqual({ a: 1, nested: { foo: 'x' } })
    })

    it('keeps undeclared keys when additionalProperties is absent', () => {
      const schema: JSONSchema = {
        type: 'object',
        properties: { a: { type: 'number' } },
        required: ['a'],
      }
      const parse = evalGenerated<(input: unknown) => unknown>(generateParserFunction(schema, 'Loose'), 'parseLoose')

      expect(parse({ a: 1, extra: 'fine' })).toEqual({ a: 1, extra: 'fine' })
    })

    it('throws on undeclared keys in strict mode', () => {
      const parse = evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(strictKeysSchema, 'Demo', { strict: true }),
        'parseDemo',
      )

      expect(parse({ a: 1, nested: { foo: 'x' } })).toEqual({ a: 1, nested: { foo: 'x' } })
      expect(() => parse({ a: 1, nested: { foo: 'x' }, evil: true })).toThrow('[Demo] unknown property "evil"')
      expect(() => parse({ a: 1, nested: { foo: 'x', evil: 2 } })).toThrow('[Demo_Nested] unknown property "evil"')
    })

    it('inlines !== comparisons for the strict-key sweep below the threshold', () => {
      const result = generateParserFunction(strictKeysSchema, 'Demo', { strict: true })

      expect(result).toContain('_k !== "a" && _k !== "nested"')
      expect(result).not.toContain('_knownKeysDemo = new Set')
    })

    it('falls back to a hoisted Set for the strict-key sweep above the threshold', () => {
      const properties = Object.fromEntries(
        Array.from({ length: 20 }, (_, i) => [`k${i}`, { type: 'string' as const }]),
      )
      const wide: JSONSchema = { type: 'object', properties, additionalProperties: false }
      const result = generateParserFunction(wide, 'Wide', { strict: true })

      expect(result).toContain('_knownKeysWide = new Set(')
      expect(result).toContain('!_knownKeysWide.has(_k)')
    })

    it('rejects undeclared keys in the shape validator', () => {
      // The shape predicate gates the fast path, so it has to refuse inputs
      // the parser would strip — otherwise extras would survive `{ ...input }`.
      const combined = `${generateShapeValidator(strictKeysSchema, 'Demo', false)}\n\n${generateParserFunction(strictKeysSchema, 'Demo')}`
      const isShape = evalGenerated<(input: unknown) => boolean>(combined, 'validateDemoShape')

      expect(isShape({ a: 1, nested: { foo: 'x' } })).toBe(true)
      expect(isShape({ a: 1, nested: { foo: 'x' }, evil: true })).toBe(false)
      expect(isShape({ a: 1, nested: { foo: 'x', evil: 2 } })).toBe(false)
    })
  })

  describe('stripUnknown', () => {
    // A nested object schema with no additionalProperties keyword, so the
    // default parser preserves extras and stripUnknown is what removes them.
    const nestedSchema: JSONSchema = {
      type: 'object',
      properties: {
        a: { type: 'string' },
        nested: { type: 'object', properties: { b: { type: 'number' } }, required: ['b'] },
      },
      required: ['a', 'nested'],
    }
    const withExtras = { a: 'x', extra: 1, nested: { b: 2, extra: 3 } }

    const parserFor = (schema: JSONSchema, options: Parameters<typeof generateParserFunction>[2]) =>
      evalGenerated<(input: unknown) => Record<string, unknown>>(
        generateParserFunction(schema, 'T', { useRefImports: true, ...options }),
        'parseT',
      )

    it('defaults to preserving undeclared keys', () => {
      const parse = parserFor(nestedSchema, {})
      expect(parse(withExtras)).toEqual({ a: 'x', extra: 1, nested: { b: 2, extra: 3 } })
    })

    it('drops undeclared keys at every nesting level', () => {
      const parse = parserFor(nestedSchema, { stripUnknown: true })
      expect(parse(withExtras)).toEqual({ a: 'x', nested: { b: 2 } })
    })

    it('keeps keys declared via patternProperties and drops only the truly-undeclared', () => {
      const withPatterns: JSONSchema = {
        type: 'object',
        properties: { a: { type: 'string' } },
        patternProperties: { '^x-': { type: 'string' } },
        required: ['a'],
      }
      const parse = parserFor(withPatterns, { stripUnknown: true })
      // `x-keep` matches the pattern → declared → kept; `junk` → dropped.
      expect(parse({ a: 'ok', 'x-keep': 'yes', junk: 'x' })).toEqual({ a: 'ok', 'x-keep': 'yes' })
    })

    it('strips extras on both the fast path (no extras) and the slow path (extras present)', () => {
      const parse = parserFor(nestedSchema, { stripUnknown: true })
      // No extras: declared-only input still parses correctly.
      expect(parse({ a: 'x', nested: { b: 2 } })).toEqual({ a: 'x', nested: { b: 2 } })
      // Extras at either level go through the slow path and are stripped.
      expect(parse({ a: 'x', nested: { b: 2, extra: 3 } })).toEqual({ a: 'x', nested: { b: 2 } })
    })

    it('composes with strict: throws on wrong types and missing required, but strips extras', () => {
      const parse = parserFor(nestedSchema, { strict: true, stripUnknown: true })
      expect(parse(withExtras)).toEqual({ a: 'x', nested: { b: 2 } })
      expect(() => parse({ a: 1, nested: { b: 2 } })).toThrow()
      expect(() => parse({ a: 'x' })).toThrow()
    })

    it('yields to additionalProperties: false — rejecting wins over stripping in strict mode', () => {
      const closed: JSONSchema = {
        type: 'object',
        properties: { a: { type: 'string' } },
        required: ['a'],
        additionalProperties: false,
      }
      const parse = parserFor(closed, { strict: true, stripUnknown: true })
      expect(parse({ a: 'x' })).toEqual({ a: 'x' })
      // An undeclared key throws rather than being silently stripped.
      expect(() => parse({ a: 'x', extra: 1 })).toThrow()
    })

    it('strips extras for additionalProperties: false in non-strict mode (unchanged behaviour)', () => {
      const closed: JSONSchema = {
        type: 'object',
        properties: { a: { type: 'string' } },
        required: ['a'],
        additionalProperties: false,
      }
      // stripUnknown is redundant here; the result is the same with or without it.
      for (const stripUnknown of [false, true]) {
        const parse = parserFor(closed, { stripUnknown })
        expect(parse({ a: 'x', extra: 1 })).toEqual({ a: 'x' })
      }
    })
  })

  describe('coerces to a valid instance of the declared type', () => {
    const parse = (schema: JSONSchema) =>
      evalGenerated<(input: unknown) => unknown>(generateParserFunction(schema, 'Root'), 'parseRoot')

    it('coerces a non-member of a top-level enum to the first member', () => {
      const p = parse({ type: 'string', enum: ['a', 'b'] })
      expect(p('z')).toBe('a')
      expect(p('b')).toBe('b')
    })

    it('coerces a non-matching value of a top-level const to the const', () => {
      const p = parse({ const: 'fixed' })
      expect(p('other')).toBe('fixed')
    })

    it('coerces a non-member of an enum property to the first member', () => {
      const p = parse({ type: 'object', properties: { k: { type: 'string', enum: ['a', 'b'] } }, required: ['k'] })
      expect(p({ k: 'z' })).toEqual({ k: 'a' })
    })

    it('validates a top-level union and coerces a non-member toward its best branch', () => {
      // A non-member is repaired by the branch's own coercion, exactly as a
      // *property* of that branch's shape already was — `{ a: { type: 'string' } }`
      // turns `true` into `"true"`. The top-level union used to discard the value
      // and emit the branch default instead, which was the only place in the
      // generator where a coercible scalar was thrown away rather than converted.
      const p = parse({ anyOf: [{ type: 'string' }, { type: 'number' }] })
      expect(p('s')).toBe('s')
      expect(p(5)).toBe(5)
      expect(p(true)).toBe('true')
      expect(p({})).toBe('[object Object]')
      // `undefined` has nothing to convert, so it still falls back to the default.
      expect(p(undefined)).toBe('')
    })

    it('coerces any input to null for a null type', () => {
      expect(parse({ type: 'null' })('anything')).toBe(null)
    })

    it('fills required const/null props in the non-object fallback', () => {
      const p = parse({
        type: 'object',
        properties: { role: { const: 7 }, x: { type: 'null' } },
        required: ['role', 'x'],
      })
      expect(p('not an object')).toEqual({ role: 7, x: null })
      expect(p({ role: 1, x: 5 })).toEqual({ role: 7, x: null })
    })

    it('coerces each element of a scalar array', () => {
      expect(parse({ type: 'array', items: { type: 'number' } })([1, 'x', true])).toEqual([1, 0, 1])
      const obj = parse({
        type: 'object',
        properties: { tags: { type: 'array', items: { type: 'string' } } },
        required: ['tags'],
      })
      expect(obj({ tags: ['a', 1, true] })).toEqual({ tags: ['a', '1', 'true'] })
      expect(obj({ tags: ['a', 'b'] })).toEqual({ tags: ['a', 'b'] }) // already valid, untouched
    })

    it('coerces each element of an enum array to a member', () => {
      // Root-level array of enum items.
      expect(parse({ type: 'array', items: { type: 'string', enum: ['a', 'b'] } })(['a', 'z', 'b'])).toEqual([
        'a',
        'a',
        'b',
      ])
      // Property-level array of enum items — including a type-less enum.
      const obj = parse({
        type: 'object',
        properties: { kinds: { type: 'array', items: { enum: ['x', 'y'] } } },
        required: ['kinds'],
      })
      expect(obj({ kinds: ['x', 'nope'] })).toEqual({ kinds: ['x', 'x'] })
      expect(obj({ kinds: ['y', 'x'] })).toEqual({ kinds: ['y', 'x'] }) // already valid, untouched
    })
  })

  describe('tuple prefixItems', () => {
    const coerce = (schema: JSONSchema, rootSchema?: Record<string, unknown>) =>
      evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(schema, 'Root', rootSchema ? { rootSchema } : undefined),
        'parseRoot',
      )
    const strict = (schema: JSONSchema, rootSchema?: Record<string, unknown>) =>
      evalGenerated<(input: unknown) => unknown>(
        generateParserFunction(schema, 'Root', { strict: true, ...(rootSchema ? { rootSchema } : {}) }),
        'parseRoot',
      )

    const tupleProp: JSONSchema = {
      type: 'object',
      properties: { pair: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }], items: false } },
      required: ['pair'],
    }

    describe('coerce mode', () => {
      it('coerces each position through its own subschema', () => {
        // Position 0 is a string (a number is String()-coerced), position 1 a
        // number (a numeric string is Number()-coerced).
        expect(coerce(tupleProp)({ pair: [42, '7'] })).toEqual({ pair: ['42', 7] })
      })

      it('leaves an already well-typed tuple untouched (fast path)', () => {
        expect(coerce(tupleProp)({ pair: ['hi', 3] })).toEqual({ pair: ['hi', 3] })
      })

      it('caps extra elements when items is false', () => {
        expect(coerce(tupleProp)({ pair: ['hi', 3, 'extra', 9] })).toEqual({ pair: ['hi', 3] })
      })

      it('keeps extra elements when items is not false', () => {
        const open: JSONSchema = {
          type: 'object',
          properties: { pair: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }] } },
          required: ['pair'],
        }
        // Prefix positions are still coerced; trailing elements pass through.
        expect(coerce(open)({ pair: [1, '2', 'tail'] })).toEqual({ pair: ['1', 2, 'tail'] })
      })

      it('keeps absent trailing positions of a shorter array', () => {
        expect(coerce(tupleProp)({ pair: [5] })).toEqual({ pair: ['5'] })
      })

      it('coerces a non-array to an empty array', () => {
        expect(coerce(tupleProp)({ pair: 'nope' })).toEqual({ pair: [] })
      })

      it('coerces a root-level tuple', () => {
        const root: JSONSchema = {
          type: 'array',
          prefixItems: [{ type: 'string' }, { type: 'integer' }],
          items: false,
        }
        expect(coerce(root)([9, '4', 'x'])).toEqual(['9', 4])
        expect(coerce(root)('notarray')).toEqual([])
      })

      it('resolves and coerces $refs inside root tuple positions', () => {
        const rootSchema = {
          $defs: { Id: { type: 'integer' }, Tag: { type: 'string', enum: ['a', 'b'] } },
          type: 'array',
          prefixItems: [{ $ref: '#/$defs/Id' }, { $ref: '#/$defs/Tag' }],
          items: false,
        }
        const p = coerce(rootSchema as unknown as JSONSchema, rootSchema)
        // Id position coerces "7" → 7; Tag position defaults a non-member to 'a'.
        expect(p(['7', 'zzz', 'extra'])).toEqual([7, 'a'])
      })
    })

    describe('strict mode', () => {
      it('accepts a well-typed tuple unchanged', () => {
        expect(strict(tupleProp)({ pair: ['hi', 3] })).toEqual({ pair: ['hi', 3] })
      })

      it('throws on a wrong-typed position', () => {
        expect(() => strict(tupleProp)({ pair: ['hi', 'notnum'] })).toThrow(/'pair'\[1\] expected number/)
        expect(() => strict(tupleProp)({ pair: [1, 3] })).toThrow(/'pair'\[0\] expected string/)
      })

      it('throws on extra elements when items is false', () => {
        expect(() => strict(tupleProp)({ pair: ['hi', 3, 'extra'] })).toThrow(/must NOT have more than 2 items/)
      })

      it('accepts extra elements when items is not false', () => {
        const open: JSONSchema = {
          type: 'object',
          properties: { pair: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }] } },
          required: ['pair'],
        }
        expect(strict(open)({ pair: ['hi', 3, 'extra'] })).toEqual({ pair: ['hi', 3, 'extra'] })
      })

      it('accepts a shorter array (prefixItems does not require presence)', () => {
        expect(strict(tupleProp)({ pair: ['hi'] })).toEqual({ pair: ['hi'] })
        expect(strict(tupleProp)({ pair: [] })).toEqual({ pair: [] })
      })

      it('asserts a root-level tuple', () => {
        const root: JSONSchema = {
          type: 'array',
          prefixItems: [{ type: 'string' }, { type: 'integer' }],
          items: false,
        }
        expect(strict(root)(['hi', 2])).toEqual(['hi', 2])
        expect(() => strict(root)(['hi', 2.5])).toThrow(/\[1\] expected integer/)
        expect(() => strict(root)(['hi', 2, 3])).toThrow(/must NOT have more than 2 items/)
      })

      it('resolves and asserts $refs inside tuple positions', () => {
        const rootSchema = {
          $defs: { Id: { type: 'integer' }, Tag: { type: 'string', enum: ['a', 'b'] } },
          type: 'object',
          properties: {
            entry: {
              type: 'array',
              prefixItems: [{ $ref: '#/$defs/Id' }, { $ref: '#/$defs/Tag' }],
              items: false,
            },
          },
          required: ['entry'],
        }
        const p = strict(rootSchema as unknown as JSONSchema, rootSchema)
        expect(p({ entry: [7, 'a'] })).toEqual({ entry: [7, 'a'] })
        expect(() => p({ entry: ['notint', 'a'] })).toThrow(/'entry'\[0\] expected integer/)
        expect(() => p({ entry: [7, 'zzz'] })).toThrow(/'entry'\[1\] must be one of/)
      })
    })
  })

  // A required property whose schema constrains nothing used to emit
  // `input.x ?? <default>`, and `??` replaced an explicit `null` too, although
  // `null` is a valid value for every one of these schemas.
  it('keeps an explicit null on a required type-less property', () => {
    const parse = evalGenerated<(input: unknown) => unknown>(
      generateParserFunction(
        { type: 'object', properties: { x: { default: 5 } }, required: ['x'] } as JSONSchema,
        'Root',
        { strict: false },
      ),
      'parseRoot',
    )
    expect(parse({ x: null })).toEqual({ x: null })
    expect(parse({ x: 'kept' })).toEqual({ x: 'kept' })
    expect(parse({})).toEqual({ x: 5 })
  })

  it('keeps an explicit null on a required union whose branches check nothing', () => {
    const parse = evalGenerated<(input: unknown) => unknown>(
      generateParserFunction(
        { type: 'object', properties: { x: { anyOf: [{}, { default: 1 }] } }, required: ['x'] } as JSONSchema,
        'Root',
        { strict: false },
      ),
      'parseRoot',
    )
    expect(parse({ x: null })).toEqual({ x: null })
  })
})
