/* flight-recorder v0.18.0 */
import { createRequire as __frCreateRequire } from "node:module"; const require = __frCreateRequire(import.meta.url);
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: !0 });
};

// src/server/sidecar.ts
import crypto2 from "node:crypto";
import http from "node:http";
import net from "node:net";
import os6 from "node:os";
import path11 from "node:path";
import { pathToFileURL } from "node:url";

// node_modules/zod/v3/external.js
var external_exports = {};
__export(external_exports, {
  BRAND: () => BRAND,
  DIRTY: () => DIRTY,
  EMPTY_PATH: () => EMPTY_PATH,
  INVALID: () => INVALID,
  NEVER: () => NEVER,
  OK: () => OK,
  ParseStatus: () => ParseStatus,
  Schema: () => ZodType,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBigInt: () => ZodBigInt,
  ZodBoolean: () => ZodBoolean,
  ZodBranded: () => ZodBranded,
  ZodCatch: () => ZodCatch,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodEffects: () => ZodEffects,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNativeEnum: () => ZodNativeEnum,
  ZodNever: () => ZodNever,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodParsedType: () => ZodParsedType,
  ZodPipeline: () => ZodPipeline,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSchema: () => ZodType,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodSymbol: () => ZodSymbol,
  ZodTransformer: () => ZodEffects,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  addIssueToContext: () => addIssueToContext,
  any: () => anyType,
  array: () => arrayType,
  bigint: () => bigIntType,
  boolean: () => booleanType,
  coerce: () => coerce,
  custom: () => custom,
  date: () => dateType,
  datetimeRegex: () => datetimeRegex,
  defaultErrorMap: () => en_default,
  discriminatedUnion: () => discriminatedUnionType,
  effect: () => effectsType,
  enum: () => enumType,
  function: () => functionType,
  getErrorMap: () => getErrorMap,
  getParsedType: () => getParsedType,
  instanceof: () => instanceOfType,
  intersection: () => intersectionType,
  isAborted: () => isAborted,
  isAsync: () => isAsync,
  isDirty: () => isDirty,
  isValid: () => isValid,
  late: () => late,
  lazy: () => lazyType,
  literal: () => literalType,
  makeIssue: () => makeIssue,
  map: () => mapType,
  nan: () => nanType,
  nativeEnum: () => nativeEnumType,
  never: () => neverType,
  null: () => nullType,
  nullable: () => nullableType,
  number: () => numberType,
  object: () => objectType,
  objectUtil: () => objectUtil,
  oboolean: () => oboolean,
  onumber: () => onumber,
  optional: () => optionalType,
  ostring: () => ostring,
  pipeline: () => pipelineType,
  preprocess: () => preprocessType,
  promise: () => promiseType,
  quotelessJson: () => quotelessJson,
  record: () => recordType,
  set: () => setType,
  setErrorMap: () => setErrorMap,
  strictObject: () => strictObjectType,
  string: () => stringType,
  symbol: () => symbolType,
  transformer: () => effectsType,
  tuple: () => tupleType,
  undefined: () => undefinedType,
  union: () => unionType,
  unknown: () => unknownType,
  util: () => util,
  void: () => voidType
});

// node_modules/zod/v3/helpers/util.js
var util;
(function(util2) {
  util2.assertEqual = (_) => {
  };
  function assertIs(_arg) {
  }
  util2.assertIs = assertIs;
  function assertNever(_x) {
    throw new Error();
  }
  util2.assertNever = assertNever, util2.arrayToEnum = (items) => {
    let obj = {};
    for (let item of items)
      obj[item] = item;
    return obj;
  }, util2.getValidEnumValues = (obj) => {
    let validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] != "number"), filtered = {};
    for (let k of validKeys)
      filtered[k] = obj[k];
    return util2.objectValues(filtered);
  }, util2.objectValues = (obj) => util2.objectKeys(obj).map(function(e) {
    return obj[e];
  }), util2.objectKeys = typeof Object.keys == "function" ? (obj) => Object.keys(obj) : (object) => {
    let keys = [];
    for (let key in object)
      Object.prototype.hasOwnProperty.call(object, key) && keys.push(key);
    return keys;
  }, util2.find = (arr, checker) => {
    for (let item of arr)
      if (checker(item))
        return item;
  }, util2.isInteger = typeof Number.isInteger == "function" ? (val) => Number.isInteger(val) : (val) => typeof val == "number" && Number.isFinite(val) && Math.floor(val) === val;
  function joinValues(array, separator = " | ") {
    return array.map((val) => typeof val == "string" ? `'${val}'` : val).join(separator);
  }
  util2.joinValues = joinValues, util2.jsonStringifyReplacer = (_, value) => typeof value == "bigint" ? value.toString() : value;
})(util || (util = {}));
var objectUtil;
(function(objectUtil2) {
  objectUtil2.mergeShapes = (first, second) => ({
    ...first,
    ...second
    // second overwrites first
  });
})(objectUtil || (objectUtil = {}));
var ZodParsedType = util.arrayToEnum([
  "string",
  "nan",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "bigint",
  "symbol",
  "function",
  "undefined",
  "null",
  "array",
  "object",
  "unknown",
  "promise",
  "void",
  "never",
  "map",
  "set"
]), getParsedType = (data) => {
  switch (typeof data) {
    case "undefined":
      return ZodParsedType.undefined;
    case "string":
      return ZodParsedType.string;
    case "number":
      return Number.isNaN(data) ? ZodParsedType.nan : ZodParsedType.number;
    case "boolean":
      return ZodParsedType.boolean;
    case "function":
      return ZodParsedType.function;
    case "bigint":
      return ZodParsedType.bigint;
    case "symbol":
      return ZodParsedType.symbol;
    case "object":
      return Array.isArray(data) ? ZodParsedType.array : data === null ? ZodParsedType.null : data.then && typeof data.then == "function" && data.catch && typeof data.catch == "function" ? ZodParsedType.promise : typeof Map < "u" && data instanceof Map ? ZodParsedType.map : typeof Set < "u" && data instanceof Set ? ZodParsedType.set : typeof Date < "u" && data instanceof Date ? ZodParsedType.date : ZodParsedType.object;
    default:
      return ZodParsedType.unknown;
  }
};

// node_modules/zod/v3/ZodError.js
var ZodIssueCode = util.arrayToEnum([
  "invalid_type",
  "invalid_literal",
  "custom",
  "invalid_union",
  "invalid_union_discriminator",
  "invalid_enum_value",
  "unrecognized_keys",
  "invalid_arguments",
  "invalid_return_type",
  "invalid_date",
  "invalid_string",
  "too_small",
  "too_big",
  "invalid_intersection_types",
  "not_multiple_of",
  "not_finite"
]), quotelessJson = (obj) => JSON.stringify(obj, null, 2).replace(/"([^"]+)":/g, "$1:"), ZodError = class _ZodError extends Error {
  get errors() {
    return this.issues;
  }
  constructor(issues) {
    super(), this.issues = [], this.addIssue = (sub) => {
      this.issues = [...this.issues, sub];
    }, this.addIssues = (subs = []) => {
      this.issues = [...this.issues, ...subs];
    };
    let actualProto = new.target.prototype;
    Object.setPrototypeOf ? Object.setPrototypeOf(this, actualProto) : this.__proto__ = actualProto, this.name = "ZodError", this.issues = issues;
  }
  format(_mapper) {
    let mapper = _mapper || function(issue) {
      return issue.message;
    }, fieldErrors = { _errors: [] }, processError = (error) => {
      for (let issue of error.issues)
        if (issue.code === "invalid_union")
          issue.unionErrors.map(processError);
        else if (issue.code === "invalid_return_type")
          processError(issue.returnTypeError);
        else if (issue.code === "invalid_arguments")
          processError(issue.argumentsError);
        else if (issue.path.length === 0)
          fieldErrors._errors.push(mapper(issue));
        else {
          let curr = fieldErrors, i = 0;
          for (; i < issue.path.length; ) {
            let el = issue.path[i];
            i === issue.path.length - 1 ? (curr[el] = curr[el] || { _errors: [] }, curr[el]._errors.push(mapper(issue))) : curr[el] = curr[el] || { _errors: [] }, curr = curr[el], i++;
          }
        }
    };
    return processError(this), fieldErrors;
  }
  static assert(value) {
    if (!(value instanceof _ZodError))
      throw new Error(`Not a ZodError: ${value}`);
  }
  toString() {
    return this.message;
  }
  get message() {
    return JSON.stringify(this.issues, util.jsonStringifyReplacer, 2);
  }
  get isEmpty() {
    return this.issues.length === 0;
  }
  flatten(mapper = (issue) => issue.message) {
    let fieldErrors = {}, formErrors = [];
    for (let sub of this.issues)
      if (sub.path.length > 0) {
        let firstEl = sub.path[0];
        fieldErrors[firstEl] = fieldErrors[firstEl] || [], fieldErrors[firstEl].push(mapper(sub));
      } else
        formErrors.push(mapper(sub));
    return { formErrors, fieldErrors };
  }
  get formErrors() {
    return this.flatten();
  }
};
ZodError.create = (issues) => new ZodError(issues);

// node_modules/zod/v3/locales/en.js
var errorMap = (issue, _ctx) => {
  let message;
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      issue.received === ZodParsedType.undefined ? message = "Required" : message = `Expected ${issue.expected}, received ${issue.received}`;
      break;
    case ZodIssueCode.invalid_literal:
      message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util.jsonStringifyReplacer)}`;
      break;
    case ZodIssueCode.unrecognized_keys:
      message = `Unrecognized key(s) in object: ${util.joinValues(issue.keys, ", ")}`;
      break;
    case ZodIssueCode.invalid_union:
      message = "Invalid input";
      break;
    case ZodIssueCode.invalid_union_discriminator:
      message = `Invalid discriminator value. Expected ${util.joinValues(issue.options)}`;
      break;
    case ZodIssueCode.invalid_enum_value:
      message = `Invalid enum value. Expected ${util.joinValues(issue.options)}, received '${issue.received}'`;
      break;
    case ZodIssueCode.invalid_arguments:
      message = "Invalid function arguments";
      break;
    case ZodIssueCode.invalid_return_type:
      message = "Invalid function return type";
      break;
    case ZodIssueCode.invalid_date:
      message = "Invalid date";
      break;
    case ZodIssueCode.invalid_string:
      typeof issue.validation == "object" ? "includes" in issue.validation ? (message = `Invalid input: must include "${issue.validation.includes}"`, typeof issue.validation.position == "number" && (message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`)) : "startsWith" in issue.validation ? message = `Invalid input: must start with "${issue.validation.startsWith}"` : "endsWith" in issue.validation ? message = `Invalid input: must end with "${issue.validation.endsWith}"` : util.assertNever(issue.validation) : issue.validation !== "regex" ? message = `Invalid ${issue.validation}` : message = "Invalid";
      break;
    case ZodIssueCode.too_small:
      issue.type === "array" ? message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? "at least" : "more than"} ${issue.minimum} element(s)` : issue.type === "string" ? message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? "at least" : "over"} ${issue.minimum} character(s)` : issue.type === "number" ? message = `Number must be ${issue.exact ? "exactly equal to " : issue.inclusive ? "greater than or equal to " : "greater than "}${issue.minimum}` : issue.type === "bigint" ? message = `Number must be ${issue.exact ? "exactly equal to " : issue.inclusive ? "greater than or equal to " : "greater than "}${issue.minimum}` : issue.type === "date" ? message = `Date must be ${issue.exact ? "exactly equal to " : issue.inclusive ? "greater than or equal to " : "greater than "}${new Date(Number(issue.minimum))}` : message = "Invalid input";
      break;
    case ZodIssueCode.too_big:
      issue.type === "array" ? message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? "at most" : "less than"} ${issue.maximum} element(s)` : issue.type === "string" ? message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? "at most" : "under"} ${issue.maximum} character(s)` : issue.type === "number" ? message = `Number must be ${issue.exact ? "exactly" : issue.inclusive ? "less than or equal to" : "less than"} ${issue.maximum}` : issue.type === "bigint" ? message = `BigInt must be ${issue.exact ? "exactly" : issue.inclusive ? "less than or equal to" : "less than"} ${issue.maximum}` : issue.type === "date" ? message = `Date must be ${issue.exact ? "exactly" : issue.inclusive ? "smaller than or equal to" : "smaller than"} ${new Date(Number(issue.maximum))}` : message = "Invalid input";
      break;
    case ZodIssueCode.custom:
      message = "Invalid input";
      break;
    case ZodIssueCode.invalid_intersection_types:
      message = "Intersection results could not be merged";
      break;
    case ZodIssueCode.not_multiple_of:
      message = `Number must be a multiple of ${issue.multipleOf}`;
      break;
    case ZodIssueCode.not_finite:
      message = "Number must be finite";
      break;
    default:
      message = _ctx.defaultError, util.assertNever(issue);
  }
  return { message };
}, en_default = errorMap;

// node_modules/zod/v3/errors.js
var overrideErrorMap = en_default;
function setErrorMap(map) {
  overrideErrorMap = map;
}
function getErrorMap() {
  return overrideErrorMap;
}

// node_modules/zod/v3/helpers/parseUtil.js
var makeIssue = (params) => {
  let { data, path: path12, errorMaps, issueData } = params, fullPath = [...path12, ...issueData.path || []], fullIssue = {
    ...issueData,
    path: fullPath
  };
  if (issueData.message !== void 0)
    return {
      ...issueData,
      path: fullPath,
      message: issueData.message
    };
  let errorMessage = "", maps = errorMaps.filter((m) => !!m).slice().reverse();
  for (let map of maps)
    errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
  return {
    ...issueData,
    path: fullPath,
    message: errorMessage
  };
}, EMPTY_PATH = [];
function addIssueToContext(ctx, issueData) {
  let overrideMap = getErrorMap(), issue = makeIssue({
    issueData,
    data: ctx.data,
    path: ctx.path,
    errorMaps: [
      ctx.common.contextualErrorMap,
      // contextual error map is first priority
      ctx.schemaErrorMap,
      // then schema-bound map if available
      overrideMap,
      // then global override map
      overrideMap === en_default ? void 0 : en_default
      // then global default map
    ].filter((x) => !!x)
  });
  ctx.common.issues.push(issue);
}
var ParseStatus = class _ParseStatus {
  constructor() {
    this.value = "valid";
  }
  dirty() {
    this.value === "valid" && (this.value = "dirty");
  }
  abort() {
    this.value !== "aborted" && (this.value = "aborted");
  }
  static mergeArray(status, results) {
    let arrayValue = [];
    for (let s of results) {
      if (s.status === "aborted")
        return INVALID;
      s.status === "dirty" && status.dirty(), arrayValue.push(s.value);
    }
    return { status: status.value, value: arrayValue };
  }
  static async mergeObjectAsync(status, pairs) {
    let syncPairs = [];
    for (let pair of pairs) {
      let key = await pair.key, value = await pair.value;
      syncPairs.push({
        key,
        value
      });
    }
    return _ParseStatus.mergeObjectSync(status, syncPairs);
  }
  static mergeObjectSync(status, pairs) {
    let finalObject = {};
    for (let pair of pairs) {
      let { key, value } = pair;
      if (key.status === "aborted" || value.status === "aborted")
        return INVALID;
      key.status === "dirty" && status.dirty(), value.status === "dirty" && status.dirty(), key.value !== "__proto__" && (typeof value.value < "u" || pair.alwaysSet) && (finalObject[key.value] = value.value);
    }
    return { status: status.value, value: finalObject };
  }
}, INVALID = Object.freeze({
  status: "aborted"
}), DIRTY = (value) => ({ status: "dirty", value }), OK = (value) => ({ status: "valid", value }), isAborted = (x) => x.status === "aborted", isDirty = (x) => x.status === "dirty", isValid = (x) => x.status === "valid", isAsync = (x) => typeof Promise < "u" && x instanceof Promise;

// node_modules/zod/v3/helpers/errorUtil.js
var errorUtil;
(function(errorUtil2) {
  errorUtil2.errToObj = (message) => typeof message == "string" ? { message } : message || {}, errorUtil2.toString = (message) => typeof message == "string" ? message : message?.message;
})(errorUtil || (errorUtil = {}));

// node_modules/zod/v3/types.js
var ParseInputLazyPath = class {
  constructor(parent, value, path12, key) {
    this._cachedPath = [], this.parent = parent, this.data = value, this._path = path12, this._key = key;
  }
  get path() {
    return this._cachedPath.length || (Array.isArray(this._key) ? this._cachedPath.push(...this._path, ...this._key) : this._cachedPath.push(...this._path, this._key)), this._cachedPath;
  }
}, handleResult = (ctx, result) => {
  if (isValid(result))
    return { success: !0, data: result.value };
  if (!ctx.common.issues.length)
    throw new Error("Validation failed but no issues detected.");
  return {
    success: !1,
    get error() {
      if (this._error)
        return this._error;
      let error = new ZodError(ctx.common.issues);
      return this._error = error, this._error;
    }
  };
};
function processCreateParams(params) {
  if (!params)
    return {};
  let { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error))
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  return errorMap2 ? { errorMap: errorMap2, description } : { errorMap: (iss, ctx) => {
    let { message } = params;
    return iss.code === "invalid_enum_value" ? { message: message ?? ctx.defaultError } : typeof ctx.data > "u" ? { message: message ?? required_error ?? ctx.defaultError } : iss.code !== "invalid_type" ? { message: ctx.defaultError } : { message: message ?? invalid_type_error ?? ctx.defaultError };
  }, description };
}
var ZodType = class {
  get description() {
    return this._def.description;
  }
  _getType(input) {
    return getParsedType(input.data);
  }
  _getOrReturnCtx(input, ctx) {
    return ctx || {
      common: input.parent.common,
      data: input.data,
      parsedType: getParsedType(input.data),
      schemaErrorMap: this._def.errorMap,
      path: input.path,
      parent: input.parent
    };
  }
  _processInputParams(input) {
    return {
      status: new ParseStatus(),
      ctx: {
        common: input.parent.common,
        data: input.data,
        parsedType: getParsedType(input.data),
        schemaErrorMap: this._def.errorMap,
        path: input.path,
        parent: input.parent
      }
    };
  }
  _parseSync(input) {
    let result = this._parse(input);
    if (isAsync(result))
      throw new Error("Synchronous parse encountered promise.");
    return result;
  }
  _parseAsync(input) {
    let result = this._parse(input);
    return Promise.resolve(result);
  }
  parse(data, params) {
    let result = this.safeParse(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  safeParse(data, params) {
    let ctx = {
      common: {
        issues: [],
        async: params?.async ?? !1,
        contextualErrorMap: params?.errorMap
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    }, result = this._parseSync({ data, path: ctx.path, parent: ctx });
    return handleResult(ctx, result);
  }
  "~validate"(data) {
    let ctx = {
      common: {
        issues: [],
        async: !!this["~standard"].async
      },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    if (!this["~standard"].async)
      try {
        let result = this._parseSync({ data, path: [], parent: ctx });
        return isValid(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        };
      } catch (err) {
        err?.message?.toLowerCase()?.includes("encountered") && (this["~standard"].async = !0), ctx.common = {
          issues: [],
          async: !0
        };
      }
    return this._parseAsync({ data, path: [], parent: ctx }).then((result) => isValid(result) ? {
      value: result.value
    } : {
      issues: ctx.common.issues
    });
  }
  async parseAsync(data, params) {
    let result = await this.safeParseAsync(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  async safeParseAsync(data, params) {
    let ctx = {
      common: {
        issues: [],
        contextualErrorMap: params?.errorMap,
        async: !0
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    }, maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx }), result = await (isAsync(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
    return handleResult(ctx, result);
  }
  refine(check, message) {
    let getIssueProperties = (val) => typeof message == "string" || typeof message > "u" ? { message } : typeof message == "function" ? message(val) : message;
    return this._refinement((val, ctx) => {
      let result = check(val), setError = () => ctx.addIssue({
        code: ZodIssueCode.custom,
        ...getIssueProperties(val)
      });
      return typeof Promise < "u" && result instanceof Promise ? result.then((data) => data ? !0 : (setError(), !1)) : result ? !0 : (setError(), !1);
    });
  }
  refinement(check, refinementData) {
    return this._refinement((val, ctx) => check(val) ? !0 : (ctx.addIssue(typeof refinementData == "function" ? refinementData(val, ctx) : refinementData), !1));
  }
  _refinement(refinement) {
    return new ZodEffects({
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "refinement", refinement }
    });
  }
  superRefine(refinement) {
    return this._refinement(refinement);
  }
  constructor(def) {
    this.spa = this.safeParseAsync, this._def = def, this.parse = this.parse.bind(this), this.safeParse = this.safeParse.bind(this), this.parseAsync = this.parseAsync.bind(this), this.safeParseAsync = this.safeParseAsync.bind(this), this.spa = this.spa.bind(this), this.refine = this.refine.bind(this), this.refinement = this.refinement.bind(this), this.superRefine = this.superRefine.bind(this), this.optional = this.optional.bind(this), this.nullable = this.nullable.bind(this), this.nullish = this.nullish.bind(this), this.array = this.array.bind(this), this.promise = this.promise.bind(this), this.or = this.or.bind(this), this.and = this.and.bind(this), this.transform = this.transform.bind(this), this.brand = this.brand.bind(this), this.default = this.default.bind(this), this.catch = this.catch.bind(this), this.describe = this.describe.bind(this), this.pipe = this.pipe.bind(this), this.readonly = this.readonly.bind(this), this.isNullable = this.isNullable.bind(this), this.isOptional = this.isOptional.bind(this), this["~standard"] = {
      version: 1,
      vendor: "zod",
      validate: (data) => this["~validate"](data)
    };
  }
  optional() {
    return ZodOptional.create(this, this._def);
  }
  nullable() {
    return ZodNullable.create(this, this._def);
  }
  nullish() {
    return this.nullable().optional();
  }
  array() {
    return ZodArray.create(this);
  }
  promise() {
    return ZodPromise.create(this, this._def);
  }
  or(option) {
    return ZodUnion.create([this, option], this._def);
  }
  and(incoming) {
    return ZodIntersection.create(this, incoming, this._def);
  }
  transform(transform) {
    return new ZodEffects({
      ...processCreateParams(this._def),
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "transform", transform }
    });
  }
  default(def) {
    let defaultValueFunc = typeof def == "function" ? def : () => def;
    return new ZodDefault({
      ...processCreateParams(this._def),
      innerType: this,
      defaultValue: defaultValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodDefault
    });
  }
  brand() {
    return new ZodBranded({
      typeName: ZodFirstPartyTypeKind.ZodBranded,
      type: this,
      ...processCreateParams(this._def)
    });
  }
  catch(def) {
    let catchValueFunc = typeof def == "function" ? def : () => def;
    return new ZodCatch({
      ...processCreateParams(this._def),
      innerType: this,
      catchValue: catchValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodCatch
    });
  }
  describe(description) {
    let This = this.constructor;
    return new This({
      ...this._def,
      description
    });
  }
  pipe(target) {
    return ZodPipeline.create(this, target);
  }
  readonly() {
    return ZodReadonly.create(this);
  }
  isOptional() {
    return this.safeParse(void 0).success;
  }
  isNullable() {
    return this.safeParse(null).success;
  }
}, cuidRegex = /^c[^\s-]{8,}$/i, cuid2Regex = /^[0-9a-z]+$/, ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i, uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i, nanoidRegex = /^[a-z0-9_-]{21}$/i, jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/, durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/, emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i, _emojiRegex = "^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$", emojiRegex, ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/, ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/, ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/, base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/, dateRegexSource = "((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))", dateRegex = new RegExp(`^${dateRegexSource}$`);
function timeRegexSource(args) {
  let secondsRegexSource = "[0-5]\\d";
  args.precision ? secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}` : args.precision == null && (secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`);
  let secondsQuantifier = args.precision ? "+" : "?";
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}
function timeRegex(args) {
  return new RegExp(`^${timeRegexSource(args)}$`);
}
function datetimeRegex(args) {
  let regex = `${dateRegexSource}T${timeRegexSource(args)}`, opts = [];
  return opts.push(args.local ? "Z?" : "Z"), args.offset && opts.push("([+-]\\d{2}:?\\d{2})"), regex = `${regex}(${opts.join("|")})`, new RegExp(`^${regex}$`);
}
function isValidIP(ip, version) {
  return !!((version === "v4" || !version) && ipv4Regex.test(ip) || (version === "v6" || !version) && ipv6Regex.test(ip));
}
function isValidJWT(jwt, alg) {
  if (!jwtRegex.test(jwt))
    return !1;
  try {
    let [header] = jwt.split(".");
    if (!header)
      return !1;
    let base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "="), decoded = JSON.parse(atob(base64));
    return !(typeof decoded != "object" || decoded === null || "typ" in decoded && decoded?.typ !== "JWT" || !decoded.alg || alg && decoded.alg !== alg);
  } catch {
    return !1;
  }
}
function isValidCidr(ip, version) {
  return !!((version === "v4" || !version) && ipv4CidrRegex.test(ip) || (version === "v6" || !version) && ipv6CidrRegex.test(ip));
}
var ZodString = class _ZodString extends ZodType {
  _parse(input) {
    if (this._def.coerce && (input.data = String(input.data)), this._getType(input) !== ZodParsedType.string) {
      let ctx2 = this._getOrReturnCtx(input);
      return addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.string,
        received: ctx2.parsedType
      }), INVALID;
    }
    let status = new ParseStatus(), ctx;
    for (let check of this._def.checks)
      if (check.kind === "min")
        input.data.length < check.value && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: check.value,
          type: "string",
          inclusive: !0,
          exact: !1,
          message: check.message
        }), status.dirty());
      else if (check.kind === "max")
        input.data.length > check.value && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: check.value,
          type: "string",
          inclusive: !0,
          exact: !1,
          message: check.message
        }), status.dirty());
      else if (check.kind === "length") {
        let tooBig = input.data.length > check.value, tooSmall = input.data.length < check.value;
        (tooBig || tooSmall) && (ctx = this._getOrReturnCtx(input, ctx), tooBig ? addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: check.value,
          type: "string",
          inclusive: !0,
          exact: !0,
          message: check.message
        }) : tooSmall && addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: check.value,
          type: "string",
          inclusive: !0,
          exact: !0,
          message: check.message
        }), status.dirty());
      } else if (check.kind === "email")
        emailRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          validation: "email",
          code: ZodIssueCode.invalid_string,
          message: check.message
        }), status.dirty());
      else if (check.kind === "emoji")
        emojiRegex || (emojiRegex = new RegExp(_emojiRegex, "u")), emojiRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          validation: "emoji",
          code: ZodIssueCode.invalid_string,
          message: check.message
        }), status.dirty());
      else if (check.kind === "uuid")
        uuidRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          validation: "uuid",
          code: ZodIssueCode.invalid_string,
          message: check.message
        }), status.dirty());
      else if (check.kind === "nanoid")
        nanoidRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          validation: "nanoid",
          code: ZodIssueCode.invalid_string,
          message: check.message
        }), status.dirty());
      else if (check.kind === "cuid")
        cuidRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          validation: "cuid",
          code: ZodIssueCode.invalid_string,
          message: check.message
        }), status.dirty());
      else if (check.kind === "cuid2")
        cuid2Regex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          validation: "cuid2",
          code: ZodIssueCode.invalid_string,
          message: check.message
        }), status.dirty());
      else if (check.kind === "ulid")
        ulidRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
          validation: "ulid",
          code: ZodIssueCode.invalid_string,
          message: check.message
        }), status.dirty());
      else if (check.kind === "url")
        try {
          new URL(input.data);
        } catch {
          ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
            validation: "url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          }), status.dirty();
        }
      else check.kind === "regex" ? (check.regex.lastIndex = 0, check.regex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        validation: "regex",
        code: ZodIssueCode.invalid_string,
        message: check.message
      }), status.dirty())) : check.kind === "trim" ? input.data = input.data.trim() : check.kind === "includes" ? input.data.includes(check.value, check.position) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_string,
        validation: { includes: check.value, position: check.position },
        message: check.message
      }), status.dirty()) : check.kind === "toLowerCase" ? input.data = input.data.toLowerCase() : check.kind === "toUpperCase" ? input.data = input.data.toUpperCase() : check.kind === "startsWith" ? input.data.startsWith(check.value) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_string,
        validation: { startsWith: check.value },
        message: check.message
      }), status.dirty()) : check.kind === "endsWith" ? input.data.endsWith(check.value) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_string,
        validation: { endsWith: check.value },
        message: check.message
      }), status.dirty()) : check.kind === "datetime" ? datetimeRegex(check).test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_string,
        validation: "datetime",
        message: check.message
      }), status.dirty()) : check.kind === "date" ? dateRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_string,
        validation: "date",
        message: check.message
      }), status.dirty()) : check.kind === "time" ? timeRegex(check).test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_string,
        validation: "time",
        message: check.message
      }), status.dirty()) : check.kind === "duration" ? durationRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        validation: "duration",
        code: ZodIssueCode.invalid_string,
        message: check.message
      }), status.dirty()) : check.kind === "ip" ? isValidIP(input.data, check.version) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        validation: "ip",
        code: ZodIssueCode.invalid_string,
        message: check.message
      }), status.dirty()) : check.kind === "jwt" ? isValidJWT(input.data, check.alg) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        validation: "jwt",
        code: ZodIssueCode.invalid_string,
        message: check.message
      }), status.dirty()) : check.kind === "cidr" ? isValidCidr(input.data, check.version) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        validation: "cidr",
        code: ZodIssueCode.invalid_string,
        message: check.message
      }), status.dirty()) : check.kind === "base64" ? base64Regex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        validation: "base64",
        code: ZodIssueCode.invalid_string,
        message: check.message
      }), status.dirty()) : check.kind === "base64url" ? base64urlRegex.test(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        validation: "base64url",
        code: ZodIssueCode.invalid_string,
        message: check.message
      }), status.dirty()) : util.assertNever(check);
    return { status: status.value, value: input.data };
  }
  _regex(regex, validation, message) {
    return this.refinement((data) => regex.test(data), {
      validation,
      code: ZodIssueCode.invalid_string,
      ...errorUtil.errToObj(message)
    });
  }
  _addCheck(check) {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  email(message) {
    return this._addCheck({ kind: "email", ...errorUtil.errToObj(message) });
  }
  url(message) {
    return this._addCheck({ kind: "url", ...errorUtil.errToObj(message) });
  }
  emoji(message) {
    return this._addCheck({ kind: "emoji", ...errorUtil.errToObj(message) });
  }
  uuid(message) {
    return this._addCheck({ kind: "uuid", ...errorUtil.errToObj(message) });
  }
  nanoid(message) {
    return this._addCheck({ kind: "nanoid", ...errorUtil.errToObj(message) });
  }
  cuid(message) {
    return this._addCheck({ kind: "cuid", ...errorUtil.errToObj(message) });
  }
  cuid2(message) {
    return this._addCheck({ kind: "cuid2", ...errorUtil.errToObj(message) });
  }
  ulid(message) {
    return this._addCheck({ kind: "ulid", ...errorUtil.errToObj(message) });
  }
  base64(message) {
    return this._addCheck({ kind: "base64", ...errorUtil.errToObj(message) });
  }
  base64url(message) {
    return this._addCheck({
      kind: "base64url",
      ...errorUtil.errToObj(message)
    });
  }
  jwt(options) {
    return this._addCheck({ kind: "jwt", ...errorUtil.errToObj(options) });
  }
  ip(options) {
    return this._addCheck({ kind: "ip", ...errorUtil.errToObj(options) });
  }
  cidr(options) {
    return this._addCheck({ kind: "cidr", ...errorUtil.errToObj(options) });
  }
  datetime(options) {
    return typeof options == "string" ? this._addCheck({
      kind: "datetime",
      precision: null,
      offset: !1,
      local: !1,
      message: options
    }) : this._addCheck({
      kind: "datetime",
      precision: typeof options?.precision > "u" ? null : options?.precision,
      offset: options?.offset ?? !1,
      local: options?.local ?? !1,
      ...errorUtil.errToObj(options?.message)
    });
  }
  date(message) {
    return this._addCheck({ kind: "date", message });
  }
  time(options) {
    return typeof options == "string" ? this._addCheck({
      kind: "time",
      precision: null,
      message: options
    }) : this._addCheck({
      kind: "time",
      precision: typeof options?.precision > "u" ? null : options?.precision,
      ...errorUtil.errToObj(options?.message)
    });
  }
  duration(message) {
    return this._addCheck({ kind: "duration", ...errorUtil.errToObj(message) });
  }
  regex(regex, message) {
    return this._addCheck({
      kind: "regex",
      regex,
      ...errorUtil.errToObj(message)
    });
  }
  includes(value, options) {
    return this._addCheck({
      kind: "includes",
      value,
      position: options?.position,
      ...errorUtil.errToObj(options?.message)
    });
  }
  startsWith(value, message) {
    return this._addCheck({
      kind: "startsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  endsWith(value, message) {
    return this._addCheck({
      kind: "endsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  min(minLength, message) {
    return this._addCheck({
      kind: "min",
      value: minLength,
      ...errorUtil.errToObj(message)
    });
  }
  max(maxLength, message) {
    return this._addCheck({
      kind: "max",
      value: maxLength,
      ...errorUtil.errToObj(message)
    });
  }
  length(len, message) {
    return this._addCheck({
      kind: "length",
      value: len,
      ...errorUtil.errToObj(message)
    });
  }
  /**
   * Equivalent to `.min(1)`
   */
  nonempty(message) {
    return this.min(1, errorUtil.errToObj(message));
  }
  trim() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "trim" }]
    });
  }
  toLowerCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toLowerCase" }]
    });
  }
  toUpperCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toUpperCase" }]
    });
  }
  get isDatetime() {
    return !!this._def.checks.find((ch) => ch.kind === "datetime");
  }
  get isDate() {
    return !!this._def.checks.find((ch) => ch.kind === "date");
  }
  get isTime() {
    return !!this._def.checks.find((ch) => ch.kind === "time");
  }
  get isDuration() {
    return !!this._def.checks.find((ch) => ch.kind === "duration");
  }
  get isEmail() {
    return !!this._def.checks.find((ch) => ch.kind === "email");
  }
  get isURL() {
    return !!this._def.checks.find((ch) => ch.kind === "url");
  }
  get isEmoji() {
    return !!this._def.checks.find((ch) => ch.kind === "emoji");
  }
  get isUUID() {
    return !!this._def.checks.find((ch) => ch.kind === "uuid");
  }
  get isNANOID() {
    return !!this._def.checks.find((ch) => ch.kind === "nanoid");
  }
  get isCUID() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid");
  }
  get isCUID2() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid2");
  }
  get isULID() {
    return !!this._def.checks.find((ch) => ch.kind === "ulid");
  }
  get isIP() {
    return !!this._def.checks.find((ch) => ch.kind === "ip");
  }
  get isCIDR() {
    return !!this._def.checks.find((ch) => ch.kind === "cidr");
  }
  get isBase64() {
    return !!this._def.checks.find((ch) => ch.kind === "base64");
  }
  get isBase64url() {
    return !!this._def.checks.find((ch) => ch.kind === "base64url");
  }
  get minLength() {
    let min = null;
    for (let ch of this._def.checks)
      ch.kind === "min" && (min === null || ch.value > min) && (min = ch.value);
    return min;
  }
  get maxLength() {
    let max = null;
    for (let ch of this._def.checks)
      ch.kind === "max" && (max === null || ch.value < max) && (max = ch.value);
    return max;
  }
};
ZodString.create = (params) => new ZodString({
  checks: [],
  typeName: ZodFirstPartyTypeKind.ZodString,
  coerce: params?.coerce ?? !1,
  ...processCreateParams(params)
});
function floatSafeRemainder(val, step) {
  let valDecCount = (val.toString().split(".")[1] || "").length, stepDecCount = (step.toString().split(".")[1] || "").length, decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount, valInt = Number.parseInt(val.toFixed(decCount).replace(".", "")), stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
var ZodNumber = class _ZodNumber extends ZodType {
  constructor() {
    super(...arguments), this.min = this.gte, this.max = this.lte, this.step = this.multipleOf;
  }
  _parse(input) {
    if (this._def.coerce && (input.data = Number(input.data)), this._getType(input) !== ZodParsedType.number) {
      let ctx2 = this._getOrReturnCtx(input);
      return addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.number,
        received: ctx2.parsedType
      }), INVALID;
    }
    let ctx, status = new ParseStatus();
    for (let check of this._def.checks)
      check.kind === "int" ? util.isInteger(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: "integer",
        received: "float",
        message: check.message
      }), status.dirty()) : check.kind === "min" ? (check.inclusive ? input.data < check.value : input.data <= check.value) && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: check.value,
        type: "number",
        inclusive: check.inclusive,
        exact: !1,
        message: check.message
      }), status.dirty()) : check.kind === "max" ? (check.inclusive ? input.data > check.value : input.data >= check.value) && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        maximum: check.value,
        type: "number",
        inclusive: check.inclusive,
        exact: !1,
        message: check.message
      }), status.dirty()) : check.kind === "multipleOf" ? floatSafeRemainder(input.data, check.value) !== 0 && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.not_multiple_of,
        multipleOf: check.value,
        message: check.message
      }), status.dirty()) : check.kind === "finite" ? Number.isFinite(input.data) || (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.not_finite,
        message: check.message
      }), status.dirty()) : util.assertNever(check);
    return { status: status.value, value: input.data };
  }
  gte(value, message) {
    return this.setLimit("min", value, !0, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, !1, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, !0, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, !1, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodNumber({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodNumber({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  int(message) {
    return this._addCheck({
      kind: "int",
      message: errorUtil.toString(message)
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: !1,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: !1,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: !0,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: !0,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  finite(message) {
    return this._addCheck({
      kind: "finite",
      message: errorUtil.toString(message)
    });
  }
  safe(message) {
    return this._addCheck({
      kind: "min",
      inclusive: !0,
      value: Number.MIN_SAFE_INTEGER,
      message: errorUtil.toString(message)
    })._addCheck({
      kind: "max",
      inclusive: !0,
      value: Number.MAX_SAFE_INTEGER,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (let ch of this._def.checks)
      ch.kind === "min" && (min === null || ch.value > min) && (min = ch.value);
    return min;
  }
  get maxValue() {
    let max = null;
    for (let ch of this._def.checks)
      ch.kind === "max" && (max === null || ch.value < max) && (max = ch.value);
    return max;
  }
  get isInt() {
    return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util.isInteger(ch.value));
  }
  get isFinite() {
    let max = null, min = null;
    for (let ch of this._def.checks) {
      if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf")
        return !0;
      ch.kind === "min" ? (min === null || ch.value > min) && (min = ch.value) : ch.kind === "max" && (max === null || ch.value < max) && (max = ch.value);
    }
    return Number.isFinite(min) && Number.isFinite(max);
  }
};
ZodNumber.create = (params) => new ZodNumber({
  checks: [],
  typeName: ZodFirstPartyTypeKind.ZodNumber,
  coerce: params?.coerce || !1,
  ...processCreateParams(params)
});
var ZodBigInt = class _ZodBigInt extends ZodType {
  constructor() {
    super(...arguments), this.min = this.gte, this.max = this.lte;
  }
  _parse(input) {
    if (this._def.coerce)
      try {
        input.data = BigInt(input.data);
      } catch {
        return this._getInvalidInput(input);
      }
    if (this._getType(input) !== ZodParsedType.bigint)
      return this._getInvalidInput(input);
    let ctx, status = new ParseStatus();
    for (let check of this._def.checks)
      check.kind === "min" ? (check.inclusive ? input.data < check.value : input.data <= check.value) && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        type: "bigint",
        minimum: check.value,
        inclusive: check.inclusive,
        message: check.message
      }), status.dirty()) : check.kind === "max" ? (check.inclusive ? input.data > check.value : input.data >= check.value) && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        type: "bigint",
        maximum: check.value,
        inclusive: check.inclusive,
        message: check.message
      }), status.dirty()) : check.kind === "multipleOf" ? input.data % check.value !== BigInt(0) && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.not_multiple_of,
        multipleOf: check.value,
        message: check.message
      }), status.dirty()) : util.assertNever(check);
    return { status: status.value, value: input.data };
  }
  _getInvalidInput(input) {
    let ctx = this._getOrReturnCtx(input);
    return addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.bigint,
      received: ctx.parsedType
    }), INVALID;
  }
  gte(value, message) {
    return this.setLimit("min", value, !0, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, !1, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, !0, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, !1, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodBigInt({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodBigInt({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: !1,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: !1,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: !0,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: !0,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (let ch of this._def.checks)
      ch.kind === "min" && (min === null || ch.value > min) && (min = ch.value);
    return min;
  }
  get maxValue() {
    let max = null;
    for (let ch of this._def.checks)
      ch.kind === "max" && (max === null || ch.value < max) && (max = ch.value);
    return max;
  }
};
ZodBigInt.create = (params) => new ZodBigInt({
  checks: [],
  typeName: ZodFirstPartyTypeKind.ZodBigInt,
  coerce: params?.coerce ?? !1,
  ...processCreateParams(params)
});
var ZodBoolean = class extends ZodType {
  _parse(input) {
    if (this._def.coerce && (input.data = !!input.data), this._getType(input) !== ZodParsedType.boolean) {
      let ctx = this._getOrReturnCtx(input);
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.boolean,
        received: ctx.parsedType
      }), INVALID;
    }
    return OK(input.data);
  }
};
ZodBoolean.create = (params) => new ZodBoolean({
  typeName: ZodFirstPartyTypeKind.ZodBoolean,
  coerce: params?.coerce || !1,
  ...processCreateParams(params)
});
var ZodDate = class _ZodDate extends ZodType {
  _parse(input) {
    if (this._def.coerce && (input.data = new Date(input.data)), this._getType(input) !== ZodParsedType.date) {
      let ctx2 = this._getOrReturnCtx(input);
      return addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.date,
        received: ctx2.parsedType
      }), INVALID;
    }
    if (Number.isNaN(input.data.getTime())) {
      let ctx2 = this._getOrReturnCtx(input);
      return addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_date
      }), INVALID;
    }
    let status = new ParseStatus(), ctx;
    for (let check of this._def.checks)
      check.kind === "min" ? input.data.getTime() < check.value && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        message: check.message,
        inclusive: !0,
        exact: !1,
        minimum: check.value,
        type: "date"
      }), status.dirty()) : check.kind === "max" ? input.data.getTime() > check.value && (ctx = this._getOrReturnCtx(input, ctx), addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        message: check.message,
        inclusive: !0,
        exact: !1,
        maximum: check.value,
        type: "date"
      }), status.dirty()) : util.assertNever(check);
    return {
      status: status.value,
      value: new Date(input.data.getTime())
    };
  }
  _addCheck(check) {
    return new _ZodDate({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  min(minDate, message) {
    return this._addCheck({
      kind: "min",
      value: minDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  max(maxDate, message) {
    return this._addCheck({
      kind: "max",
      value: maxDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  get minDate() {
    let min = null;
    for (let ch of this._def.checks)
      ch.kind === "min" && (min === null || ch.value > min) && (min = ch.value);
    return min != null ? new Date(min) : null;
  }
  get maxDate() {
    let max = null;
    for (let ch of this._def.checks)
      ch.kind === "max" && (max === null || ch.value < max) && (max = ch.value);
    return max != null ? new Date(max) : null;
  }
};
ZodDate.create = (params) => new ZodDate({
  checks: [],
  coerce: params?.coerce || !1,
  typeName: ZodFirstPartyTypeKind.ZodDate,
  ...processCreateParams(params)
});
var ZodSymbol = class extends ZodType {
  _parse(input) {
    if (this._getType(input) !== ZodParsedType.symbol) {
      let ctx = this._getOrReturnCtx(input);
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.symbol,
        received: ctx.parsedType
      }), INVALID;
    }
    return OK(input.data);
  }
};
ZodSymbol.create = (params) => new ZodSymbol({
  typeName: ZodFirstPartyTypeKind.ZodSymbol,
  ...processCreateParams(params)
});
var ZodUndefined = class extends ZodType {
  _parse(input) {
    if (this._getType(input) !== ZodParsedType.undefined) {
      let ctx = this._getOrReturnCtx(input);
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.undefined,
        received: ctx.parsedType
      }), INVALID;
    }
    return OK(input.data);
  }
};
ZodUndefined.create = (params) => new ZodUndefined({
  typeName: ZodFirstPartyTypeKind.ZodUndefined,
  ...processCreateParams(params)
});
var ZodNull = class extends ZodType {
  _parse(input) {
    if (this._getType(input) !== ZodParsedType.null) {
      let ctx = this._getOrReturnCtx(input);
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.null,
        received: ctx.parsedType
      }), INVALID;
    }
    return OK(input.data);
  }
};
ZodNull.create = (params) => new ZodNull({
  typeName: ZodFirstPartyTypeKind.ZodNull,
  ...processCreateParams(params)
});
var ZodAny = class extends ZodType {
  constructor() {
    super(...arguments), this._any = !0;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodAny.create = (params) => new ZodAny({
  typeName: ZodFirstPartyTypeKind.ZodAny,
  ...processCreateParams(params)
});
var ZodUnknown = class extends ZodType {
  constructor() {
    super(...arguments), this._unknown = !0;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodUnknown.create = (params) => new ZodUnknown({
  typeName: ZodFirstPartyTypeKind.ZodUnknown,
  ...processCreateParams(params)
});
var ZodNever = class extends ZodType {
  _parse(input) {
    let ctx = this._getOrReturnCtx(input);
    return addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.never,
      received: ctx.parsedType
    }), INVALID;
  }
};
ZodNever.create = (params) => new ZodNever({
  typeName: ZodFirstPartyTypeKind.ZodNever,
  ...processCreateParams(params)
});
var ZodVoid = class extends ZodType {
  _parse(input) {
    if (this._getType(input) !== ZodParsedType.undefined) {
      let ctx = this._getOrReturnCtx(input);
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.void,
        received: ctx.parsedType
      }), INVALID;
    }
    return OK(input.data);
  }
};
ZodVoid.create = (params) => new ZodVoid({
  typeName: ZodFirstPartyTypeKind.ZodVoid,
  ...processCreateParams(params)
});
var ZodArray = class _ZodArray extends ZodType {
  _parse(input) {
    let { ctx, status } = this._processInputParams(input), def = this._def;
    if (ctx.parsedType !== ZodParsedType.array)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      }), INVALID;
    if (def.exactLength !== null) {
      let tooBig = ctx.data.length > def.exactLength.value, tooSmall = ctx.data.length < def.exactLength.value;
      (tooBig || tooSmall) && (addIssueToContext(ctx, {
        code: tooBig ? ZodIssueCode.too_big : ZodIssueCode.too_small,
        minimum: tooSmall ? def.exactLength.value : void 0,
        maximum: tooBig ? def.exactLength.value : void 0,
        type: "array",
        inclusive: !0,
        exact: !0,
        message: def.exactLength.message
      }), status.dirty());
    }
    if (def.minLength !== null && ctx.data.length < def.minLength.value && (addIssueToContext(ctx, {
      code: ZodIssueCode.too_small,
      minimum: def.minLength.value,
      type: "array",
      inclusive: !0,
      exact: !1,
      message: def.minLength.message
    }), status.dirty()), def.maxLength !== null && ctx.data.length > def.maxLength.value && (addIssueToContext(ctx, {
      code: ZodIssueCode.too_big,
      maximum: def.maxLength.value,
      type: "array",
      inclusive: !0,
      exact: !1,
      message: def.maxLength.message
    }), status.dirty()), ctx.common.async)
      return Promise.all([...ctx.data].map((item, i) => def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i)))).then((result2) => ParseStatus.mergeArray(status, result2));
    let result = [...ctx.data].map((item, i) => def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    return ParseStatus.mergeArray(status, result);
  }
  get element() {
    return this._def.type;
  }
  min(minLength, message) {
    return new _ZodArray({
      ...this._def,
      minLength: { value: minLength, message: errorUtil.toString(message) }
    });
  }
  max(maxLength, message) {
    return new _ZodArray({
      ...this._def,
      maxLength: { value: maxLength, message: errorUtil.toString(message) }
    });
  }
  length(len, message) {
    return new _ZodArray({
      ...this._def,
      exactLength: { value: len, message: errorUtil.toString(message) }
    });
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodArray.create = (schema, params) => new ZodArray({
  type: schema,
  minLength: null,
  maxLength: null,
  exactLength: null,
  typeName: ZodFirstPartyTypeKind.ZodArray,
  ...processCreateParams(params)
});
function deepPartialify(schema) {
  if (schema instanceof ZodObject) {
    let newShape = {};
    for (let key in schema.shape) {
      let fieldSchema = schema.shape[key];
      newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
    }
    return new ZodObject({
      ...schema._def,
      shape: () => newShape
    });
  } else return schema instanceof ZodArray ? new ZodArray({
    ...schema._def,
    type: deepPartialify(schema.element)
  }) : schema instanceof ZodOptional ? ZodOptional.create(deepPartialify(schema.unwrap())) : schema instanceof ZodNullable ? ZodNullable.create(deepPartialify(schema.unwrap())) : schema instanceof ZodTuple ? ZodTuple.create(schema.items.map((item) => deepPartialify(item))) : schema;
}
var ZodObject = class _ZodObject extends ZodType {
  constructor() {
    super(...arguments), this._cached = null, this.nonstrict = this.passthrough, this.augment = this.extend;
  }
  _getCached() {
    if (this._cached !== null)
      return this._cached;
    let shape = this._def.shape(), keys = util.objectKeys(shape);
    return this._cached = { shape, keys }, this._cached;
  }
  _parse(input) {
    if (this._getType(input) !== ZodParsedType.object) {
      let ctx2 = this._getOrReturnCtx(input);
      return addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx2.parsedType
      }), INVALID;
    }
    let { status, ctx } = this._processInputParams(input), { shape, keys: shapeKeys } = this._getCached(), extraKeys = [];
    if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip"))
      for (let key in ctx.data)
        shapeKeys.includes(key) || extraKeys.push(key);
    let pairs = [];
    for (let key of shapeKeys) {
      let keyValidator = shape[key], value = ctx.data[key];
      pairs.push({
        key: { status: "valid", value: key },
        value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (this._def.catchall instanceof ZodNever) {
      let unknownKeys = this._def.unknownKeys;
      if (unknownKeys === "passthrough")
        for (let key of extraKeys)
          pairs.push({
            key: { status: "valid", value: key },
            value: { status: "valid", value: ctx.data[key] }
          });
      else if (unknownKeys === "strict")
        extraKeys.length > 0 && (addIssueToContext(ctx, {
          code: ZodIssueCode.unrecognized_keys,
          keys: extraKeys
        }), status.dirty());
      else if (unknownKeys !== "strip")
        throw new Error("Internal ZodObject error: invalid unknownKeys value.");
    } else {
      let catchall = this._def.catchall;
      for (let key of extraKeys) {
        let value = ctx.data[key];
        pairs.push({
          key: { status: "valid", value: key },
          value: catchall._parse(
            new ParseInputLazyPath(ctx, value, ctx.path, key)
            //, ctx.child(key), value, getParsedType(value)
          ),
          alwaysSet: key in ctx.data
        });
      }
    }
    return ctx.common.async ? Promise.resolve().then(async () => {
      let syncPairs = [];
      for (let pair of pairs) {
        let key = await pair.key, value = await pair.value;
        syncPairs.push({
          key,
          value,
          alwaysSet: pair.alwaysSet
        });
      }
      return syncPairs;
    }).then((syncPairs) => ParseStatus.mergeObjectSync(status, syncPairs)) : ParseStatus.mergeObjectSync(status, pairs);
  }
  get shape() {
    return this._def.shape();
  }
  strict(message) {
    return errorUtil.errToObj, new _ZodObject({
      ...this._def,
      unknownKeys: "strict",
      ...message !== void 0 ? {
        errorMap: (issue, ctx) => {
          let defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
          return issue.code === "unrecognized_keys" ? {
            message: errorUtil.errToObj(message).message ?? defaultError
          } : {
            message: defaultError
          };
        }
      } : {}
    });
  }
  strip() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strip"
    });
  }
  passthrough() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "passthrough"
    });
  }
  // const AugmentFactory =
  //   <Def extends ZodObjectDef>(def: Def) =>
  //   <Augmentation extends ZodRawShape>(
  //     augmentation: Augmentation
  //   ): ZodObject<
  //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
  //     Def["unknownKeys"],
  //     Def["catchall"]
  //   > => {
  //     return new ZodObject({
  //       ...def,
  //       shape: () => ({
  //         ...def.shape(),
  //         ...augmentation,
  //       }),
  //     }) as any;
  //   };
  extend(augmentation) {
    return new _ZodObject({
      ...this._def,
      shape: () => ({
        ...this._def.shape(),
        ...augmentation
      })
    });
  }
  /**
   * Prior to zod@1.0.12 there was a bug in the
   * inferred type of merged objects. Please
   * upgrade if you are experiencing issues.
   */
  merge(merging) {
    return new _ZodObject({
      unknownKeys: merging._def.unknownKeys,
      catchall: merging._def.catchall,
      shape: () => ({
        ...this._def.shape(),
        ...merging._def.shape()
      }),
      typeName: ZodFirstPartyTypeKind.ZodObject
    });
  }
  // merge<
  //   Incoming extends AnyZodObject,
  //   Augmentation extends Incoming["shape"],
  //   NewOutput extends {
  //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
  //       ? Augmentation[k]["_output"]
  //       : k extends keyof Output
  //       ? Output[k]
  //       : never;
  //   },
  //   NewInput extends {
  //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
  //       ? Augmentation[k]["_input"]
  //       : k extends keyof Input
  //       ? Input[k]
  //       : never;
  //   }
  // >(
  //   merging: Incoming
  // ): ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"],
  //   NewOutput,
  //   NewInput
  // > {
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  setKey(key, schema) {
    return this.augment({ [key]: schema });
  }
  // merge<Incoming extends AnyZodObject>(
  //   merging: Incoming
  // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
  // ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"]
  // > {
  //   // const mergedShape = objectUtil.mergeShapes(
  //   //   this._def.shape(),
  //   //   merging._def.shape()
  //   // );
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  catchall(index) {
    return new _ZodObject({
      ...this._def,
      catchall: index
    });
  }
  pick(mask) {
    let shape = {};
    for (let key of util.objectKeys(mask))
      mask[key] && this.shape[key] && (shape[key] = this.shape[key]);
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  omit(mask) {
    let shape = {};
    for (let key of util.objectKeys(this.shape))
      mask[key] || (shape[key] = this.shape[key]);
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  /**
   * @deprecated
   */
  deepPartial() {
    return deepPartialify(this);
  }
  partial(mask) {
    let newShape = {};
    for (let key of util.objectKeys(this.shape)) {
      let fieldSchema = this.shape[key];
      mask && !mask[key] ? newShape[key] = fieldSchema : newShape[key] = fieldSchema.optional();
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  required(mask) {
    let newShape = {};
    for (let key of util.objectKeys(this.shape))
      if (mask && !mask[key])
        newShape[key] = this.shape[key];
      else {
        let newField = this.shape[key];
        for (; newField instanceof ZodOptional; )
          newField = newField._def.innerType;
        newShape[key] = newField;
      }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  keyof() {
    return createZodEnum(util.objectKeys(this.shape));
  }
};
ZodObject.create = (shape, params) => new ZodObject({
  shape: () => shape,
  unknownKeys: "strip",
  catchall: ZodNever.create(),
  typeName: ZodFirstPartyTypeKind.ZodObject,
  ...processCreateParams(params)
});
ZodObject.strictCreate = (shape, params) => new ZodObject({
  shape: () => shape,
  unknownKeys: "strict",
  catchall: ZodNever.create(),
  typeName: ZodFirstPartyTypeKind.ZodObject,
  ...processCreateParams(params)
});
ZodObject.lazycreate = (shape, params) => new ZodObject({
  shape,
  unknownKeys: "strip",
  catchall: ZodNever.create(),
  typeName: ZodFirstPartyTypeKind.ZodObject,
  ...processCreateParams(params)
});
var ZodUnion = class extends ZodType {
  _parse(input) {
    let { ctx } = this._processInputParams(input), options = this._def.options;
    function handleResults(results) {
      for (let result of results)
        if (result.result.status === "valid")
          return result.result;
      for (let result of results)
        if (result.result.status === "dirty")
          return ctx.common.issues.push(...result.ctx.common.issues), result.result;
      let unionErrors = results.map((result) => new ZodError(result.ctx.common.issues));
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      }), INVALID;
    }
    if (ctx.common.async)
      return Promise.all(options.map(async (option) => {
        let childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        return {
          result: await option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: childCtx
          }),
          ctx: childCtx
        };
      })).then(handleResults);
    {
      let dirty, issues = [];
      for (let option of options) {
        let childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        }, result = option._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: childCtx
        });
        if (result.status === "valid")
          return result;
        result.status === "dirty" && !dirty && (dirty = { result, ctx: childCtx }), childCtx.common.issues.length && issues.push(childCtx.common.issues);
      }
      if (dirty)
        return ctx.common.issues.push(...dirty.ctx.common.issues), dirty.result;
      let unionErrors = issues.map((issues2) => new ZodError(issues2));
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      }), INVALID;
    }
  }
  get options() {
    return this._def.options;
  }
};
ZodUnion.create = (types, params) => new ZodUnion({
  options: types,
  typeName: ZodFirstPartyTypeKind.ZodUnion,
  ...processCreateParams(params)
});
var getDiscriminator = (type) => type instanceof ZodLazy ? getDiscriminator(type.schema) : type instanceof ZodEffects ? getDiscriminator(type.innerType()) : type instanceof ZodLiteral ? [type.value] : type instanceof ZodEnum ? type.options : type instanceof ZodNativeEnum ? util.objectValues(type.enum) : type instanceof ZodDefault ? getDiscriminator(type._def.innerType) : type instanceof ZodUndefined ? [void 0] : type instanceof ZodNull ? [null] : type instanceof ZodOptional ? [void 0, ...getDiscriminator(type.unwrap())] : type instanceof ZodNullable ? [null, ...getDiscriminator(type.unwrap())] : type instanceof ZodBranded || type instanceof ZodReadonly ? getDiscriminator(type.unwrap()) : type instanceof ZodCatch ? getDiscriminator(type._def.innerType) : [], ZodDiscriminatedUnion = class _ZodDiscriminatedUnion extends ZodType {
  _parse(input) {
    let { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      }), INVALID;
    let discriminator = this.discriminator, discriminatorValue = ctx.data[discriminator], option = this.optionsMap.get(discriminatorValue);
    return option ? ctx.common.async ? option._parseAsync({
      data: ctx.data,
      path: ctx.path,
      parent: ctx
    }) : option._parseSync({
      data: ctx.data,
      path: ctx.path,
      parent: ctx
    }) : (addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_union_discriminator,
      options: Array.from(this.optionsMap.keys()),
      path: [discriminator]
    }), INVALID);
  }
  get discriminator() {
    return this._def.discriminator;
  }
  get options() {
    return this._def.options;
  }
  get optionsMap() {
    return this._def.optionsMap;
  }
  /**
   * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
   * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
   * have a different value for each object in the union.
   * @param discriminator the name of the discriminator property
   * @param types an array of object schemas
   * @param params
   */
  static create(discriminator, options, params) {
    let optionsMap = /* @__PURE__ */ new Map();
    for (let type of options) {
      let discriminatorValues = getDiscriminator(type.shape[discriminator]);
      if (!discriminatorValues.length)
        throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
      for (let value of discriminatorValues) {
        if (optionsMap.has(value))
          throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
        optionsMap.set(value, type);
      }
    }
    return new _ZodDiscriminatedUnion({
      typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
      discriminator,
      options,
      optionsMap,
      ...processCreateParams(params)
    });
  }
};
function mergeValues(a, b) {
  let aType = getParsedType(a), bType = getParsedType(b);
  if (a === b)
    return { valid: !0, data: a };
  if (aType === ZodParsedType.object && bType === ZodParsedType.object) {
    let bKeys = util.objectKeys(b), sharedKeys = util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1), newObj = { ...a, ...b };
    for (let key of sharedKeys) {
      let sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid)
        return { valid: !1 };
      newObj[key] = sharedValue.data;
    }
    return { valid: !0, data: newObj };
  } else if (aType === ZodParsedType.array && bType === ZodParsedType.array) {
    if (a.length !== b.length)
      return { valid: !1 };
    let newArray = [];
    for (let index = 0; index < a.length; index++) {
      let itemA = a[index], itemB = b[index], sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid)
        return { valid: !1 };
      newArray.push(sharedValue.data);
    }
    return { valid: !0, data: newArray };
  } else return aType === ZodParsedType.date && bType === ZodParsedType.date && +a == +b ? { valid: !0, data: a } : { valid: !1 };
}
var ZodIntersection = class extends ZodType {
  _parse(input) {
    let { status, ctx } = this._processInputParams(input), handleParsed = (parsedLeft, parsedRight) => {
      if (isAborted(parsedLeft) || isAborted(parsedRight))
        return INVALID;
      let merged = mergeValues(parsedLeft.value, parsedRight.value);
      return merged.valid ? ((isDirty(parsedLeft) || isDirty(parsedRight)) && status.dirty(), { status: status.value, value: merged.data }) : (addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_intersection_types
      }), INVALID);
    };
    return ctx.common.async ? Promise.all([
      this._def.left._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }),
      this._def.right._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      })
    ]).then(([left, right]) => handleParsed(left, right)) : handleParsed(this._def.left._parseSync({
      data: ctx.data,
      path: ctx.path,
      parent: ctx
    }), this._def.right._parseSync({
      data: ctx.data,
      path: ctx.path,
      parent: ctx
    }));
  }
};
ZodIntersection.create = (left, right, params) => new ZodIntersection({
  left,
  right,
  typeName: ZodFirstPartyTypeKind.ZodIntersection,
  ...processCreateParams(params)
});
var ZodTuple = class _ZodTuple extends ZodType {
  _parse(input) {
    let { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.array)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      }), INVALID;
    if (ctx.data.length < this._def.items.length)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: this._def.items.length,
        inclusive: !0,
        exact: !1,
        type: "array"
      }), INVALID;
    !this._def.rest && ctx.data.length > this._def.items.length && (addIssueToContext(ctx, {
      code: ZodIssueCode.too_big,
      maximum: this._def.items.length,
      inclusive: !0,
      exact: !1,
      type: "array"
    }), status.dirty());
    let items = [...ctx.data].map((item, itemIndex) => {
      let schema = this._def.items[itemIndex] || this._def.rest;
      return schema ? schema._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex)) : null;
    }).filter((x) => !!x);
    return ctx.common.async ? Promise.all(items).then((results) => ParseStatus.mergeArray(status, results)) : ParseStatus.mergeArray(status, items);
  }
  get items() {
    return this._def.items;
  }
  rest(rest) {
    return new _ZodTuple({
      ...this._def,
      rest
    });
  }
};
ZodTuple.create = (schemas, params) => {
  if (!Array.isArray(schemas))
    throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
  return new ZodTuple({
    items: schemas,
    typeName: ZodFirstPartyTypeKind.ZodTuple,
    rest: null,
    ...processCreateParams(params)
  });
};
var ZodRecord = class _ZodRecord extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    let { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      }), INVALID;
    let pairs = [], keyType = this._def.keyType, valueType = this._def.valueType;
    for (let key in ctx.data)
      pairs.push({
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
        value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    return ctx.common.async ? ParseStatus.mergeObjectAsync(status, pairs) : ParseStatus.mergeObjectSync(status, pairs);
  }
  get element() {
    return this._def.valueType;
  }
  static create(first, second, third) {
    return second instanceof ZodType ? new _ZodRecord({
      keyType: first,
      valueType: second,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(third)
    }) : new _ZodRecord({
      keyType: ZodString.create(),
      valueType: first,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(second)
    });
  }
}, ZodMap = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    let { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.map)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.map,
        received: ctx.parsedType
      }), INVALID;
    let keyType = this._def.keyType, valueType = this._def.valueType, pairs = [...ctx.data.entries()].map(([key, value], index) => ({
      key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
      value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
    }));
    if (ctx.common.async) {
      let finalMap = /* @__PURE__ */ new Map();
      return Promise.resolve().then(async () => {
        for (let pair of pairs) {
          let key = await pair.key, value = await pair.value;
          if (key.status === "aborted" || value.status === "aborted")
            return INVALID;
          (key.status === "dirty" || value.status === "dirty") && status.dirty(), finalMap.set(key.value, value.value);
        }
        return { status: status.value, value: finalMap };
      });
    } else {
      let finalMap = /* @__PURE__ */ new Map();
      for (let pair of pairs) {
        let key = pair.key, value = pair.value;
        if (key.status === "aborted" || value.status === "aborted")
          return INVALID;
        (key.status === "dirty" || value.status === "dirty") && status.dirty(), finalMap.set(key.value, value.value);
      }
      return { status: status.value, value: finalMap };
    }
  }
};
ZodMap.create = (keyType, valueType, params) => new ZodMap({
  valueType,
  keyType,
  typeName: ZodFirstPartyTypeKind.ZodMap,
  ...processCreateParams(params)
});
var ZodSet = class _ZodSet extends ZodType {
  _parse(input) {
    let { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.set)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.set,
        received: ctx.parsedType
      }), INVALID;
    let def = this._def;
    def.minSize !== null && ctx.data.size < def.minSize.value && (addIssueToContext(ctx, {
      code: ZodIssueCode.too_small,
      minimum: def.minSize.value,
      type: "set",
      inclusive: !0,
      exact: !1,
      message: def.minSize.message
    }), status.dirty()), def.maxSize !== null && ctx.data.size > def.maxSize.value && (addIssueToContext(ctx, {
      code: ZodIssueCode.too_big,
      maximum: def.maxSize.value,
      type: "set",
      inclusive: !0,
      exact: !1,
      message: def.maxSize.message
    }), status.dirty());
    let valueType = this._def.valueType;
    function finalizeSet(elements2) {
      let parsedSet = /* @__PURE__ */ new Set();
      for (let element of elements2) {
        if (element.status === "aborted")
          return INVALID;
        element.status === "dirty" && status.dirty(), parsedSet.add(element.value);
      }
      return { status: status.value, value: parsedSet };
    }
    let elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    return ctx.common.async ? Promise.all(elements).then((elements2) => finalizeSet(elements2)) : finalizeSet(elements);
  }
  min(minSize, message) {
    return new _ZodSet({
      ...this._def,
      minSize: { value: minSize, message: errorUtil.toString(message) }
    });
  }
  max(maxSize, message) {
    return new _ZodSet({
      ...this._def,
      maxSize: { value: maxSize, message: errorUtil.toString(message) }
    });
  }
  size(size, message) {
    return this.min(size, message).max(size, message);
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodSet.create = (valueType, params) => new ZodSet({
  valueType,
  minSize: null,
  maxSize: null,
  typeName: ZodFirstPartyTypeKind.ZodSet,
  ...processCreateParams(params)
});
var ZodFunction = class _ZodFunction extends ZodType {
  constructor() {
    super(...arguments), this.validate = this.implement;
  }
  _parse(input) {
    let { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.function)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.function,
        received: ctx.parsedType
      }), INVALID;
    function makeArgsIssue(args, error) {
      return makeIssue({
        data: args,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_arguments,
          argumentsError: error
        }
      });
    }
    function makeReturnsIssue(returns, error) {
      return makeIssue({
        data: returns,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_return_type,
          returnTypeError: error
        }
      });
    }
    let params = { errorMap: ctx.common.contextualErrorMap }, fn = ctx.data;
    if (this._def.returns instanceof ZodPromise) {
      let me = this;
      return OK(async function(...args) {
        let error = new ZodError([]), parsedArgs = await me._def.args.parseAsync(args, params).catch((e) => {
          throw error.addIssue(makeArgsIssue(args, e)), error;
        }), result = await Reflect.apply(fn, this, parsedArgs);
        return await me._def.returns._def.type.parseAsync(result, params).catch((e) => {
          throw error.addIssue(makeReturnsIssue(result, e)), error;
        });
      });
    } else {
      let me = this;
      return OK(function(...args) {
        let parsedArgs = me._def.args.safeParse(args, params);
        if (!parsedArgs.success)
          throw new ZodError([makeArgsIssue(args, parsedArgs.error)]);
        let result = Reflect.apply(fn, this, parsedArgs.data), parsedReturns = me._def.returns.safeParse(result, params);
        if (!parsedReturns.success)
          throw new ZodError([makeReturnsIssue(result, parsedReturns.error)]);
        return parsedReturns.data;
      });
    }
  }
  parameters() {
    return this._def.args;
  }
  returnType() {
    return this._def.returns;
  }
  args(...items) {
    return new _ZodFunction({
      ...this._def,
      args: ZodTuple.create(items).rest(ZodUnknown.create())
    });
  }
  returns(returnType) {
    return new _ZodFunction({
      ...this._def,
      returns: returnType
    });
  }
  implement(func) {
    return this.parse(func);
  }
  strictImplement(func) {
    return this.parse(func);
  }
  static create(args, returns, params) {
    return new _ZodFunction({
      args: args || ZodTuple.create([]).rest(ZodUnknown.create()),
      returns: returns || ZodUnknown.create(),
      typeName: ZodFirstPartyTypeKind.ZodFunction,
      ...processCreateParams(params)
    });
  }
}, ZodLazy = class extends ZodType {
  get schema() {
    return this._def.getter();
  }
  _parse(input) {
    let { ctx } = this._processInputParams(input);
    return this._def.getter()._parse({ data: ctx.data, path: ctx.path, parent: ctx });
  }
};
ZodLazy.create = (getter, params) => new ZodLazy({
  getter,
  typeName: ZodFirstPartyTypeKind.ZodLazy,
  ...processCreateParams(params)
});
var ZodLiteral = class extends ZodType {
  _parse(input) {
    if (input.data !== this._def.value) {
      let ctx = this._getOrReturnCtx(input);
      return addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_literal,
        expected: this._def.value
      }), INVALID;
    }
    return { status: "valid", value: input.data };
  }
  get value() {
    return this._def.value;
  }
};
ZodLiteral.create = (value, params) => new ZodLiteral({
  value,
  typeName: ZodFirstPartyTypeKind.ZodLiteral,
  ...processCreateParams(params)
});
function createZodEnum(values, params) {
  return new ZodEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodEnum,
    ...processCreateParams(params)
  });
}
var ZodEnum = class _ZodEnum extends ZodType {
  _parse(input) {
    if (typeof input.data != "string") {
      let ctx = this._getOrReturnCtx(input), expectedValues = this._def.values;
      return addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      }), INVALID;
    }
    if (this._cache || (this._cache = new Set(this._def.values)), !this._cache.has(input.data)) {
      let ctx = this._getOrReturnCtx(input), expectedValues = this._def.values;
      return addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      }), INVALID;
    }
    return OK(input.data);
  }
  get options() {
    return this._def.values;
  }
  get enum() {
    let enumValues = {};
    for (let val of this._def.values)
      enumValues[val] = val;
    return enumValues;
  }
  get Values() {
    let enumValues = {};
    for (let val of this._def.values)
      enumValues[val] = val;
    return enumValues;
  }
  get Enum() {
    let enumValues = {};
    for (let val of this._def.values)
      enumValues[val] = val;
    return enumValues;
  }
  extract(values, newDef = this._def) {
    return _ZodEnum.create(values, {
      ...this._def,
      ...newDef
    });
  }
  exclude(values, newDef = this._def) {
    return _ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
      ...this._def,
      ...newDef
    });
  }
};
ZodEnum.create = createZodEnum;
var ZodNativeEnum = class extends ZodType {
  _parse(input) {
    let nativeEnumValues = util.getValidEnumValues(this._def.values), ctx = this._getOrReturnCtx(input);
    if (ctx.parsedType !== ZodParsedType.string && ctx.parsedType !== ZodParsedType.number) {
      let expectedValues = util.objectValues(nativeEnumValues);
      return addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      }), INVALID;
    }
    if (this._cache || (this._cache = new Set(util.getValidEnumValues(this._def.values))), !this._cache.has(input.data)) {
      let expectedValues = util.objectValues(nativeEnumValues);
      return addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      }), INVALID;
    }
    return OK(input.data);
  }
  get enum() {
    return this._def.values;
  }
};
ZodNativeEnum.create = (values, params) => new ZodNativeEnum({
  values,
  typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
  ...processCreateParams(params)
});
var ZodPromise = class extends ZodType {
  unwrap() {
    return this._def.type;
  }
  _parse(input) {
    let { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.promise && ctx.common.async === !1)
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.promise,
        received: ctx.parsedType
      }), INVALID;
    let promisified = ctx.parsedType === ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
    return OK(promisified.then((data) => this._def.type.parseAsync(data, {
      path: ctx.path,
      errorMap: ctx.common.contextualErrorMap
    })));
  }
};
ZodPromise.create = (schema, params) => new ZodPromise({
  type: schema,
  typeName: ZodFirstPartyTypeKind.ZodPromise,
  ...processCreateParams(params)
});
var ZodEffects = class extends ZodType {
  innerType() {
    return this._def.schema;
  }
  sourceType() {
    return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
  }
  _parse(input) {
    let { status, ctx } = this._processInputParams(input), effect = this._def.effect || null, checkCtx = {
      addIssue: (arg) => {
        addIssueToContext(ctx, arg), arg.fatal ? status.abort() : status.dirty();
      },
      get path() {
        return ctx.path;
      }
    };
    if (checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx), effect.type === "preprocess") {
      let processed = effect.transform(ctx.data, checkCtx);
      if (ctx.common.async)
        return Promise.resolve(processed).then(async (processed2) => {
          if (status.value === "aborted")
            return INVALID;
          let result = await this._def.schema._parseAsync({
            data: processed2,
            path: ctx.path,
            parent: ctx
          });
          return result.status === "aborted" ? INVALID : result.status === "dirty" ? DIRTY(result.value) : status.value === "dirty" ? DIRTY(result.value) : result;
        });
      {
        if (status.value === "aborted")
          return INVALID;
        let result = this._def.schema._parseSync({
          data: processed,
          path: ctx.path,
          parent: ctx
        });
        return result.status === "aborted" ? INVALID : result.status === "dirty" ? DIRTY(result.value) : status.value === "dirty" ? DIRTY(result.value) : result;
      }
    }
    if (effect.type === "refinement") {
      let executeRefinement = (acc) => {
        let result = effect.refinement(acc, checkCtx);
        if (ctx.common.async)
          return Promise.resolve(result);
        if (result instanceof Promise)
          throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
        return acc;
      };
      if (ctx.common.async === !1) {
        let inner = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        return inner.status === "aborted" ? INVALID : (inner.status === "dirty" && status.dirty(), executeRefinement(inner.value), { status: status.value, value: inner.value });
      } else
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => inner.status === "aborted" ? INVALID : (inner.status === "dirty" && status.dirty(), executeRefinement(inner.value).then(() => ({ status: status.value, value: inner.value }))));
    }
    if (effect.type === "transform")
      if (ctx.common.async === !1) {
        let base = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (!isValid(base))
          return INVALID;
        let result = effect.transform(base.value, checkCtx);
        if (result instanceof Promise)
          throw new Error("Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.");
        return { status: status.value, value: result };
      } else
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => isValid(base) ? Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
          status: status.value,
          value: result
        })) : INVALID);
    util.assertNever(effect);
  }
};
ZodEffects.create = (schema, effect, params) => new ZodEffects({
  schema,
  typeName: ZodFirstPartyTypeKind.ZodEffects,
  effect,
  ...processCreateParams(params)
});
ZodEffects.createWithPreprocess = (preprocess, schema, params) => new ZodEffects({
  schema,
  effect: { type: "preprocess", transform: preprocess },
  typeName: ZodFirstPartyTypeKind.ZodEffects,
  ...processCreateParams(params)
});
var ZodOptional = class extends ZodType {
  _parse(input) {
    return this._getType(input) === ZodParsedType.undefined ? OK(void 0) : this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodOptional.create = (type, params) => new ZodOptional({
  innerType: type,
  typeName: ZodFirstPartyTypeKind.ZodOptional,
  ...processCreateParams(params)
});
var ZodNullable = class extends ZodType {
  _parse(input) {
    return this._getType(input) === ZodParsedType.null ? OK(null) : this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodNullable.create = (type, params) => new ZodNullable({
  innerType: type,
  typeName: ZodFirstPartyTypeKind.ZodNullable,
  ...processCreateParams(params)
});
var ZodDefault = class extends ZodType {
  _parse(input) {
    let { ctx } = this._processInputParams(input), data = ctx.data;
    return ctx.parsedType === ZodParsedType.undefined && (data = this._def.defaultValue()), this._def.innerType._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  removeDefault() {
    return this._def.innerType;
  }
};
ZodDefault.create = (type, params) => new ZodDefault({
  innerType: type,
  typeName: ZodFirstPartyTypeKind.ZodDefault,
  defaultValue: typeof params.default == "function" ? params.default : () => params.default,
  ...processCreateParams(params)
});
var ZodCatch = class extends ZodType {
  _parse(input) {
    let { ctx } = this._processInputParams(input), newCtx = {
      ...ctx,
      common: {
        ...ctx.common,
        issues: []
      }
    }, result = this._def.innerType._parse({
      data: newCtx.data,
      path: newCtx.path,
      parent: {
        ...newCtx
      }
    });
    return isAsync(result) ? result.then((result2) => ({
      status: "valid",
      value: result2.status === "valid" ? result2.value : this._def.catchValue({
        get error() {
          return new ZodError(newCtx.common.issues);
        },
        input: newCtx.data
      })
    })) : {
      status: "valid",
      value: result.status === "valid" ? result.value : this._def.catchValue({
        get error() {
          return new ZodError(newCtx.common.issues);
        },
        input: newCtx.data
      })
    };
  }
  removeCatch() {
    return this._def.innerType;
  }
};
ZodCatch.create = (type, params) => new ZodCatch({
  innerType: type,
  typeName: ZodFirstPartyTypeKind.ZodCatch,
  catchValue: typeof params.catch == "function" ? params.catch : () => params.catch,
  ...processCreateParams(params)
});
var ZodNaN = class extends ZodType {
  _parse(input) {
    if (this._getType(input) !== ZodParsedType.nan) {
      let ctx = this._getOrReturnCtx(input);
      return addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.nan,
        received: ctx.parsedType
      }), INVALID;
    }
    return { status: "valid", value: input.data };
  }
};
ZodNaN.create = (params) => new ZodNaN({
  typeName: ZodFirstPartyTypeKind.ZodNaN,
  ...processCreateParams(params)
});
var BRAND = Symbol("zod_brand"), ZodBranded = class extends ZodType {
  _parse(input) {
    let { ctx } = this._processInputParams(input), data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
}, ZodPipeline = class _ZodPipeline extends ZodType {
  _parse(input) {
    let { status, ctx } = this._processInputParams(input);
    if (ctx.common.async)
      return (async () => {
        let inResult = await this._def.in._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        return inResult.status === "aborted" ? INVALID : inResult.status === "dirty" ? (status.dirty(), DIRTY(inResult.value)) : this._def.out._parseAsync({
          data: inResult.value,
          path: ctx.path,
          parent: ctx
        });
      })();
    {
      let inResult = this._def.in._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
      return inResult.status === "aborted" ? INVALID : inResult.status === "dirty" ? (status.dirty(), {
        status: "dirty",
        value: inResult.value
      }) : this._def.out._parseSync({
        data: inResult.value,
        path: ctx.path,
        parent: ctx
      });
    }
  }
  static create(a, b) {
    return new _ZodPipeline({
      in: a,
      out: b,
      typeName: ZodFirstPartyTypeKind.ZodPipeline
    });
  }
}, ZodReadonly = class extends ZodType {
  _parse(input) {
    let result = this._def.innerType._parse(input), freeze = (data) => (isValid(data) && (data.value = Object.freeze(data.value)), data);
    return isAsync(result) ? result.then((data) => freeze(data)) : freeze(result);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodReadonly.create = (type, params) => new ZodReadonly({
  innerType: type,
  typeName: ZodFirstPartyTypeKind.ZodReadonly,
  ...processCreateParams(params)
});
function cleanParams(params, data) {
  let p = typeof params == "function" ? params(data) : typeof params == "string" ? { message: params } : params;
  return typeof p == "string" ? { message: p } : p;
}
function custom(check, _params = {}, fatal) {
  return check ? ZodAny.create().superRefine((data, ctx) => {
    let r = check(data);
    if (r instanceof Promise)
      return r.then((r2) => {
        if (!r2) {
          let params = cleanParams(_params, data), _fatal = params.fatal ?? fatal ?? !0;
          ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
        }
      });
    if (!r) {
      let params = cleanParams(_params, data), _fatal = params.fatal ?? fatal ?? !0;
      ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
    }
  }) : ZodAny.create();
}
var late = {
  object: ZodObject.lazycreate
}, ZodFirstPartyTypeKind;
(function(ZodFirstPartyTypeKind2) {
  ZodFirstPartyTypeKind2.ZodString = "ZodString", ZodFirstPartyTypeKind2.ZodNumber = "ZodNumber", ZodFirstPartyTypeKind2.ZodNaN = "ZodNaN", ZodFirstPartyTypeKind2.ZodBigInt = "ZodBigInt", ZodFirstPartyTypeKind2.ZodBoolean = "ZodBoolean", ZodFirstPartyTypeKind2.ZodDate = "ZodDate", ZodFirstPartyTypeKind2.ZodSymbol = "ZodSymbol", ZodFirstPartyTypeKind2.ZodUndefined = "ZodUndefined", ZodFirstPartyTypeKind2.ZodNull = "ZodNull", ZodFirstPartyTypeKind2.ZodAny = "ZodAny", ZodFirstPartyTypeKind2.ZodUnknown = "ZodUnknown", ZodFirstPartyTypeKind2.ZodNever = "ZodNever", ZodFirstPartyTypeKind2.ZodVoid = "ZodVoid", ZodFirstPartyTypeKind2.ZodArray = "ZodArray", ZodFirstPartyTypeKind2.ZodObject = "ZodObject", ZodFirstPartyTypeKind2.ZodUnion = "ZodUnion", ZodFirstPartyTypeKind2.ZodDiscriminatedUnion = "ZodDiscriminatedUnion", ZodFirstPartyTypeKind2.ZodIntersection = "ZodIntersection", ZodFirstPartyTypeKind2.ZodTuple = "ZodTuple", ZodFirstPartyTypeKind2.ZodRecord = "ZodRecord", ZodFirstPartyTypeKind2.ZodMap = "ZodMap", ZodFirstPartyTypeKind2.ZodSet = "ZodSet", ZodFirstPartyTypeKind2.ZodFunction = "ZodFunction", ZodFirstPartyTypeKind2.ZodLazy = "ZodLazy", ZodFirstPartyTypeKind2.ZodLiteral = "ZodLiteral", ZodFirstPartyTypeKind2.ZodEnum = "ZodEnum", ZodFirstPartyTypeKind2.ZodEffects = "ZodEffects", ZodFirstPartyTypeKind2.ZodNativeEnum = "ZodNativeEnum", ZodFirstPartyTypeKind2.ZodOptional = "ZodOptional", ZodFirstPartyTypeKind2.ZodNullable = "ZodNullable", ZodFirstPartyTypeKind2.ZodDefault = "ZodDefault", ZodFirstPartyTypeKind2.ZodCatch = "ZodCatch", ZodFirstPartyTypeKind2.ZodPromise = "ZodPromise", ZodFirstPartyTypeKind2.ZodBranded = "ZodBranded", ZodFirstPartyTypeKind2.ZodPipeline = "ZodPipeline", ZodFirstPartyTypeKind2.ZodReadonly = "ZodReadonly";
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));
var instanceOfType = (cls, params = {
  message: `Input not instance of ${cls.name}`
}) => custom((data) => data instanceof cls, params), stringType = ZodString.create, numberType = ZodNumber.create, nanType = ZodNaN.create, bigIntType = ZodBigInt.create, booleanType = ZodBoolean.create, dateType = ZodDate.create, symbolType = ZodSymbol.create, undefinedType = ZodUndefined.create, nullType = ZodNull.create, anyType = ZodAny.create, unknownType = ZodUnknown.create, neverType = ZodNever.create, voidType = ZodVoid.create, arrayType = ZodArray.create, objectType = ZodObject.create, strictObjectType = ZodObject.strictCreate, unionType = ZodUnion.create, discriminatedUnionType = ZodDiscriminatedUnion.create, intersectionType = ZodIntersection.create, tupleType = ZodTuple.create, recordType = ZodRecord.create, mapType = ZodMap.create, setType = ZodSet.create, functionType = ZodFunction.create, lazyType = ZodLazy.create, literalType = ZodLiteral.create, enumType = ZodEnum.create, nativeEnumType = ZodNativeEnum.create, promiseType = ZodPromise.create, effectsType = ZodEffects.create, optionalType = ZodOptional.create, nullableType = ZodNullable.create, preprocessType = ZodEffects.createWithPreprocess, pipelineType = ZodPipeline.create, ostring = () => stringType().optional(), onumber = () => numberType().optional(), oboolean = () => booleanType().optional(), coerce = {
  string: ((arg) => ZodString.create({ ...arg, coerce: !0 })),
  number: ((arg) => ZodNumber.create({ ...arg, coerce: !0 })),
  boolean: ((arg) => ZodBoolean.create({
    ...arg,
    coerce: !0
  })),
  bigint: ((arg) => ZodBigInt.create({ ...arg, coerce: !0 })),
  date: ((arg) => ZodDate.create({ ...arg, coerce: !0 }))
};
var NEVER = INVALID;

// src/server/appService.ts
import { spawn } from "node:child_process";
import fs10 from "node:fs";
import path8 from "node:path";

// src/shared/hosts.ts
var LOCAL_HOST_ID = "local";
var VALID_HOST_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/, CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
function normalizeHostId(raw) {
  if (typeof raw != "string" || CONTROL_CHAR_RE.test(raw)) return null;
  let value = raw.trim();
  return !value || value.includes("/") || value.includes("\\") || (value = value.replace(/^ssh:/i, ""), value = value.replace(/\.(?:sqlite|db)$/i, ""), value = value.trim().toLowerCase().replace(/\s+/g, "-"), !value || value.length > 64 || value === LOCAL_HOST_ID || value === "all" || value === "." || value === ".." || value.includes("..")) ? null : VALID_HOST_ID_RE.test(value) ? value : null;
}
function deriveHostIdFromSshTarget(target) {
  if (typeof target != "string" || CONTROL_CHAR_RE.test(target)) return null;
  let value = target.trim();
  if (!value) return null;
  value = value.replace(/^ssh:\/\//i, "");
  let slashIdx = value.indexOf("/");
  slashIdx >= 0 && (value = value.slice(0, slashIdx));
  let atIdx = value.lastIndexOf("@");
  if (atIdx >= 0 && (value = value.slice(atIdx + 1)), value.startsWith("[")) {
    let closeIdx = value.indexOf("]");
    closeIdx > 1 && (value = value.slice(1, closeIdx).replace(/[^a-zA-Z0-9._-]/g, "-"));
  } else
    value = value.replace(/:\d+$/, "");
  return normalizeHostId(value);
}
function isRemoteHost(hostId) {
  return !!(hostId && hostId !== LOCAL_HOST_ID);
}
function formatHostLabel(hostId, displayName) {
  return !hostId || hostId === LOCAL_HOST_ID ? "Local" : (typeof displayName == "string" ? displayName.trim() : "") || hostId;
}
function makeProjectKey(projectPath, hostId) {
  return isRemoteHost(hostId) ? `${hostId}::${projectPath}` : projectPath;
}

// src/shared/pricing.ts
function isValidBillingPlanId(raw) {
  return raw === "payg" || raw === "google_ai" || raw === "enterprise";
}
function normalizeBillingPlanId(raw) {
  return isValidBillingPlanId(raw) ? raw : raw === "free" || raw === "pro" || raw === "ultra_5x" || raw === "ultra_20x" ? "google_ai" : "payg";
}
var MODEL_INACTIVE_THRESHOLD_MS = 720 * 60 * 60 * 1e3, PRICING_CATALOG_VERIFIED_DATE = "2026-11-28", GEMINI_PRICING_DOCS_URL = "https://ai.google.dev/gemini-api/docs/pricing", ANTHROPIC_PRICING_DOCS_URL = "https://platform.claude.com/docs/en/about-claude/pricing";
function isUnpriceablePlaceholderModel(model) {
  let normalized = (model || "").trim().toLowerCase();
  return !normalized || normalized === "auto" || normalized === "unknown";
}
function makeGeminiSource(tier, anchor, extraNote) {
  let url = anchor ? `${GEMINI_PRICING_DOCS_URL}#${anchor}` : GEMINI_PRICING_DOCS_URL, suffix = extraNote ? ` ${extraNote}` : "";
  return {
    shortLabel: "Gemini API",
    provider: "Google Gemini API",
    tier,
    verifiedDate: PRICING_CATALOG_VERIFIED_DATE,
    detail: `Built-in static reference rate from official Google Gemini API (${tier}, verified ${PRICING_CATALOG_VERIFIED_DATE}).${suffix} Not live-fetched and not Antigravity plan or credit billing.`,
    url
  };
}
function makeAnthropicSource(tier, extraNote) {
  let suffix = extraNote ? ` ${extraNote}` : "";
  return {
    shortLabel: "Anthropic API",
    provider: "Anthropic Claude API",
    tier,
    verifiedDate: PRICING_CATALOG_VERIFIED_DATE,
    detail: `Built-in static reference rate from official Anthropic Claude API (${tier}, verified ${PRICING_CATALOG_VERIFIED_DATE}).${suffix} Not live-fetched and not Antigravity plan or credit billing.`,
    url: ANTHROPIC_PRICING_DOCS_URL
  };
}
var DEFAULT_PRICING_SOURCE_INFO = {
  // Active Google Gemini 4 models
  "gemini-4-carbon": makeGeminiSource(
    "Paid Intro (thru Nov 30, 2026)",
    "gemini-4-carbon",
    "Standard paid rate becomes $4.00 / $0.20 / $20.00 starting Dec 1, 2026."
  ),
  "gemini-4-neon": makeGeminiSource(
    "Standard Paid (1M flat)",
    "gemini-4-neon"
  ),
  "gemini-4-hydrogen": makeGeminiSource(
    "Standard Paid (1M flat)",
    "gemini-4-hydrogen"
  ),
  // Active Anthropic Claude 5 / 5.5 models
  "claude-opus-5-5": makeAnthropicSource("Standard"),
  "claude-sonnet-5-5": makeAnthropicSource("Standard"),
  "claude-haiku-5-5": makeAnthropicSource(
    "Standard (\u2264100k)",
    "Prompts >100k tokens: $0.50 / $0.05 / $2.50."
  ),
  "claude-opus-5": makeAnthropicSource("Standard"),
  "claude-sonnet-5": makeAnthropicSource("Standard"),
  // Retired / Legacy Google Gemini models
  "gemini-4-argon": makeGeminiSource(
    "Paid Intro (thru Nov 30, 2026)",
    "gemini-4-argon",
    "Standard paid rate becomes $4.00 / $0.20 / $20.00 starting Dec 1, 2026."
  ),
  "gemini-3.8-flash": makeGeminiSource(
    "Paid Intro (thru Dec 31, 2026)",
    "gemini-3.8-flash",
    "Standard paid rate becomes $1.50 / $0.15 / $7.50 starting Jan 1, 2027."
  ),
  "gemini-3.6-flash": makeGeminiSource(
    "Paid Intro (thru Dec 31, 2026)",
    "gemini-3.6-flash",
    "Standard paid rate becomes $1.50 / $0.15 / $7.50 starting Jan 1, 2027."
  ),
  "gemini-3.5-flash-lite": makeGeminiSource(
    "Standard Paid",
    "gemini-3.5-flash-lite"
  ),
  "gemini-3.1-pro": makeGeminiSource(
    "Standard Paid (\u2264200k)",
    "gemini-3.1-pro-preview",
    "Prompts >200k tokens: $4.00 / $0.40 / $18.00."
  ),
  "gemini-3.1-flash-lite": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-3.1-flash-lite"
  ),
  "gemini-3-flash": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-3-flash-preview"
  ),
  "gemini-2.5-pro": makeGeminiSource(
    "Standard Paid (\u2264200k)",
    "gemini-2.5-pro",
    "Prompts >200k tokens: $2.50 / $0.25 / $15.00."
  ),
  "gemini-2.5-flash": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-2.5-flash"
  ),
  "gemini-2.5-flash-lite": makeGeminiSource(
    "Standard Paid (text/image/video)",
    "gemini-2.5-flash-lite"
  ),
  "gemini-2.0-flash": makeGeminiSource("Legacy Standard Paid"),
  // Retired / Legacy Anthropic Claude models
  "claude-opus-4-8": makeAnthropicSource("Standard"),
  "claude-opus-4-7": makeAnthropicSource("Standard"),
  "claude-opus-4-6": makeAnthropicSource("Standard"),
  "claude-opus-4-5": makeAnthropicSource("Standard"),
  "claude-haiku-4-5": makeAnthropicSource("Standard"),
  "claude-sonnet-4": makeAnthropicSource("Standard"),
  "claude-opus-4": makeAnthropicSource("Standard")
};
var DEFAULT_PRICING_RULES = [
  // Active Google Gemini 4 models
  {
    id: "gemini-4-carbon",
    pattern: "gemini-4-carbon*",
    label: "Gemini 4 Carbon",
    inputPer1M: 2,
    cacheReadPer1M: 0.1,
    outputPer1M: 10,
    enabled: !0
  },
  {
    id: "gemini-4-neon",
    pattern: "gemini-4-neon*",
    label: "Gemini 4 Neon",
    inputPer1M: 3,
    cacheReadPer1M: 0.15,
    outputPer1M: 15,
    enabled: !0
  },
  {
    id: "gemini-4-hydrogen",
    pattern: "gemini-4-hydrogen*",
    label: "Gemini 4 Hydrogen",
    inputPer1M: 1.5,
    cacheReadPer1M: 0.075,
    outputPer1M: 7.5,
    enabled: !0
  },
  // Active Anthropic Claude 5 / 5.5 models
  {
    id: "claude-opus-5-5",
    pattern: "claude-opus-5-5*",
    label: "Claude Opus 5.5",
    inputPer1M: 4,
    cacheReadPer1M: 0.2,
    outputPer1M: 20,
    enabled: !0
  },
  {
    id: "claude-sonnet-5-5",
    pattern: "claude-sonnet-5-5*",
    label: "Claude Sonnet 5.5",
    inputPer1M: 2,
    cacheReadPer1M: 0.1,
    outputPer1M: 10,
    enabled: !0
  },
  {
    id: "claude-haiku-5-5",
    pattern: "claude-haiku-5-5*",
    label: "Claude Haiku 5.5",
    inputPer1M: 0.1,
    cacheReadPer1M: 0.01,
    outputPer1M: 0.5,
    enabled: !0
  },
  {
    id: "claude-opus-5",
    pattern: "claude-opus-5*",
    label: "Claude Opus 5",
    inputPer1M: 5,
    cacheReadPer1M: 0.5,
    outputPer1M: 25,
    enabled: !0
  },
  {
    id: "claude-sonnet-5",
    pattern: "claude-sonnet-5*",
    label: "Claude Sonnet 5",
    inputPer1M: 2,
    cacheReadPer1M: 0.2,
    outputPer1M: 10,
    enabled: !0
  },
  // Retired / Legacy Google Gemini models
  {
    id: "gemini-4-argon",
    pattern: "gemini-4-argon*",
    label: "Gemini 4 Argon",
    inputPer1M: 2,
    cacheReadPer1M: 0.1,
    outputPer1M: 10,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-3.8-flash",
    pattern: "gemini-3.8-flash*",
    label: "Gemini 3.8 Flash",
    inputPer1M: 0.75,
    cacheReadPer1M: 0.075,
    outputPer1M: 3.75,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-3.6-flash",
    pattern: "gemini-3.6-flash*",
    label: "Gemini 3.6 Flash",
    inputPer1M: 0.75,
    cacheReadPer1M: 0.075,
    outputPer1M: 3.75,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-3.5-flash-lite",
    pattern: "gemini-3.5-flash-lite*",
    label: "Gemini 3.5 Flash-Lite",
    inputPer1M: 0.3,
    cacheReadPer1M: 0.03,
    outputPer1M: 2.5,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-3.1-pro",
    pattern: "gemini-3.1-pro*",
    label: "Gemini 3.1 Pro",
    inputPer1M: 2,
    cacheReadPer1M: 0.2,
    outputPer1M: 12,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-3.1-flash-lite",
    pattern: "gemini-3.1-flash-lite*",
    label: "Gemini 3.1 Flash-Lite",
    inputPer1M: 0.25,
    cacheReadPer1M: 0.025,
    outputPer1M: 1.5,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-3-flash",
    pattern: "gemini-3-flash*",
    label: "Gemini 3 Flash",
    inputPer1M: 0.5,
    cacheReadPer1M: 0.05,
    outputPer1M: 3,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-2.5-pro",
    pattern: "gemini-2.5-pro*",
    label: "Gemini 2.5 Pro",
    inputPer1M: 1.25,
    cacheReadPer1M: 0.125,
    outputPer1M: 10,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-2.5-flash",
    pattern: "gemini-2.5-flash*",
    label: "Gemini 2.5 Flash",
    inputPer1M: 0.3,
    cacheReadPer1M: 0.03,
    outputPer1M: 2.5,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-2.5-flash-lite",
    pattern: "gemini-2.5-flash-lite*",
    label: "Gemini 2.5 Flash-Lite",
    inputPer1M: 0.1,
    cacheReadPer1M: 0.01,
    outputPer1M: 0.4,
    enabled: !0,
    retired: !0
  },
  {
    id: "gemini-2.0-flash",
    pattern: "gemini-2.0-flash*",
    label: "Gemini 2.0 Flash",
    inputPer1M: 0.1,
    cacheReadPer1M: 0.025,
    outputPer1M: 0.4,
    enabled: !0,
    retired: !0
  },
  // Retired / Legacy Anthropic Claude models
  {
    id: "claude-opus-4-8",
    pattern: "claude-opus-4-8*",
    label: "Claude Opus 4.8",
    inputPer1M: 5,
    cacheReadPer1M: 0.5,
    outputPer1M: 25,
    enabled: !0,
    retired: !0
  },
  {
    id: "claude-opus-4-7",
    pattern: "claude-opus-4-7*",
    label: "Claude Opus 4.7",
    inputPer1M: 5,
    cacheReadPer1M: 0.5,
    outputPer1M: 25,
    enabled: !0,
    retired: !0
  },
  {
    id: "claude-opus-4-6",
    pattern: "claude-opus-4-6*",
    label: "Claude Opus 4.6",
    inputPer1M: 5,
    cacheReadPer1M: 0.5,
    outputPer1M: 25,
    enabled: !0,
    retired: !0
  },
  {
    id: "claude-opus-4-5",
    pattern: "claude-opus-4-5*",
    label: "Claude Opus 4.5",
    inputPer1M: 5,
    cacheReadPer1M: 0.5,
    outputPer1M: 25,
    enabled: !0,
    retired: !0
  },
  {
    id: "claude-haiku-4-5",
    pattern: "claude-haiku-4-5*",
    label: "Claude Haiku 4.5",
    inputPer1M: 1,
    cacheReadPer1M: 0.1,
    outputPer1M: 5,
    enabled: !0,
    retired: !0
  },
  {
    id: "claude-sonnet-4",
    pattern: "claude-sonnet-4*",
    label: "Claude Sonnet 4",
    inputPer1M: 3,
    cacheReadPer1M: 0.3,
    outputPer1M: 15,
    enabled: !0,
    retired: !0
  },
  {
    id: "claude-opus-4",
    pattern: "claude-opus-4*",
    label: "Claude Opus 4",
    inputPer1M: 15,
    cacheReadPer1M: 1.5,
    outputPer1M: 75,
    enabled: !0,
    retired: !0
  }
], LEGACY_DEFAULT_PRICING_UPDATES = {
  "gemini-2.5-pro": {
    pattern: "gemini-2.5-pro*",
    inputPer1M: 1.25,
    cacheReadPer1M: 0.3125,
    outputPer1M: 10
  },
  "gemini-2.5-flash": {
    pattern: "gemini-2.5-flash*",
    inputPer1M: 0.15,
    cacheReadPer1M: 0.0375,
    outputPer1M: 0.6
  }
};
function wildcardMatch(text, rawPattern) {
  let pat = rawPattern.trim().toLowerCase().slice(0, 128).replace(/\*+/g, "*"), str = text.slice(0, 256), tIdx = 0, pIdx = 0, starIdx = -1, matchIdx = 0;
  for (; tIdx < str.length; )
    if (pIdx < pat.length && (pat[pIdx] === "?" || pat[pIdx] === str[tIdx]))
      pIdx += 1, tIdx += 1;
    else if (pIdx < pat.length && pat[pIdx] === "*")
      starIdx = pIdx, matchIdx = tIdx, pIdx += 1;
    else if (starIdx !== -1)
      pIdx = starIdx + 1, matchIdx += 1, tIdx = matchIdx;
    else
      return !1;
  for (; pIdx < pat.length && pat[pIdx] === "*"; )
    pIdx += 1;
  return pIdx === pat.length;
}
function findBestRuleMatch(normalizedModel, candidates) {
  let nonEmpty = candidates.filter((r) => r.pattern.trim().length > 0), exact = nonEmpty.find(
    (r) => r.pattern.trim().toLowerCase() === normalizedModel
  );
  if (exact)
    return exact;
  let sorted = [...nonEmpty].sort(
    (a, b) => b.pattern.replace(/\*/g, "").length - a.pattern.replace(/\*/g, "").length
  );
  for (let rule of sorted)
    if (wildcardMatch(normalizedModel, rule.pattern))
      return rule;
  return null;
}
function matchPricingRule(model, rules) {
  if (isUnpriceablePlaceholderModel(model))
    return null;
  let normalized = model.trim().toLowerCase(), enabled = rules.filter((r) => r.enabled && r.pattern.trim().length > 0);
  return findBestRuleMatch(normalized, enabled);
}
function estimateStepCost(tokens, model, rules) {
  let rule = matchPricingRule(model, rules);
  if (!rule)
    return {
      unpriced: !0,
      inputUsd: null,
      cacheReadUsd: null,
      outputUsd: null,
      totalUsd: null,
      cacheSavingsUsd: null,
      matchedRule: null
    };
  let inputUsd = tokens.inputTokens / 1e6 * rule.inputPer1M, cacheReadUsd = tokens.cacheReadTokens / 1e6 * rule.cacheReadPer1M, outputUsd = tokens.outputTokens / 1e6 * rule.outputPer1M, totalUsd = inputUsd + cacheReadUsd + outputUsd, cacheSavingsUsd = tokens.cacheReadTokens / 1e6 * Math.max(0, rule.inputPer1M - rule.cacheReadPer1M);
  return {
    unpriced: !1,
    inputUsd,
    cacheReadUsd,
    outputUsd,
    totalUsd,
    cacheSavingsUsd,
    matchedRule: rule
  };
}
function aggregateCosts(steps, rules) {
  let totalUsd = 0, totalSavings = 0, anyPriced = !1, unpricedSet = /* @__PURE__ */ new Set();
  for (let step of steps) {
    let est = estimateStepCost(step, step.model, rules);
    est.unpriced || est.totalUsd === null ? isUnpriceablePlaceholderModel(step.model) || unpricedSet.add(step.model.trim()) : (anyPriced = !0, totalUsd += est.totalUsd, totalSavings += est.cacheSavingsUsd ?? 0);
  }
  return {
    estimatedCostUsd: anyPriced ? totalUsd : null,
    cacheSavingsUsd: anyPriced ? totalSavings : null,
    unpricedModels: Array.from(unpricedSet).sort()
  };
}

// src/shared/projects.ts
var UNASSIGNED_PROJECT_PATH = "Unassigned", CONVERSATIONS_PROJECT_PATH = "Conversations", OUTSIDE_OF_PROJECT_ID = "outside-of-project", DEFAULT_CLI_PROJECT_ID = "default-cli-project";
function isOutsideOfProjectId(projectId) {
  return typeof projectId == "string" && projectId.trim().toLowerCase() === OUTSIDE_OF_PROJECT_ID;
}
function isDefaultCliProjectId(projectId) {
  return typeof projectId == "string" && projectId.trim().toLowerCase() === DEFAULT_CLI_PROJECT_ID;
}
function isStandaloneProjectId(projectId) {
  return isOutsideOfProjectId(projectId) || isDefaultCliProjectId(projectId);
}
function isStandaloneConversationsProject(projectPath) {
  return projectPath === CONVERSATIONS_PROJECT_PATH;
}
function isUnassignedProject(projectPath) {
  return !projectPath || projectPath === UNASSIGNED_PROJECT_PATH;
}
function isVirtualProjectPath(projectPath) {
  return isUnassignedProject(projectPath) || isStandaloneConversationsProject(projectPath);
}

// src/server/analytics.ts
import fs4 from "node:fs";
import os2 from "node:os";
import path3 from "node:path";

// src/shared/paths.ts
function safeDecodePercent(raw) {
  return raw.replace(/(?:%[0-9A-Fa-f]{2})+/g, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      return run.replace(/%[0-7][0-9A-Fa-f]/g, (asciiSeq) => {
        try {
          return decodeURIComponent(asciiSeq);
        } catch {
          return asciiSeq;
        }
      });
    }
  });
}
function isUncOrDevicePath(p) {
  let s = (p || "").trim();
  return /^[\\/]{2}/.test(s);
}
function isRemoteFileUri(raw) {
  let trimmed = (raw || "").trim();
  if (!/^file:\/\//i.test(trimmed)) return !1;
  let rest = trimmed.slice(7);
  if (/^localhost\//i.test(rest)) {
    if (/^localhost\/\/+/i.test(rest)) return !0;
    let decoded = safeDecodePercent(rest.slice(9));
    return isUncOrDevicePath(decoded);
  }
  if (rest.startsWith("/")) {
    if (rest.startsWith("//")) return !0;
    let decoded = safeDecodePercent(rest);
    return isUncOrDevicePath(decoded);
  }
  if (/^[a-zA-Z](?::|%3[aA])(?:[\\/]|$)/.test(rest)) {
    let decoded = safeDecodePercent(rest);
    return isUncOrDevicePath(decoded);
  }
  return !0;
}
function isUnsafeRemotePath(raw) {
  return !raw || typeof raw != "string" ? !1 : isRemoteFileUri(raw) || isUncOrDevicePath(raw) ? !0 : isUncOrDevicePath(unwrapFileUri(raw));
}
function unwrapFileUri(raw) {
  let trimmed = (raw || "").trim();
  if (!/^file:\/\//i.test(trimmed)) return trimmed;
  if (isRemoteFileUri(trimmed)) return "";
  let rest = trimmed.slice(7);
  if (/^localhost\//i.test(rest) && (rest = rest.slice(9)), rest.startsWith("//")) return "";
  if (rest = rest.replace(/^(\/?[a-zA-Z])%3[aA](?=[\\/]|$)/, "$1:"), /^\/[a-zA-Z]:[\\/]/.test(rest) || /^\/[a-zA-Z]:$/.test(rest)) {
    let decoded2 = safeDecodePercent(rest.slice(1));
    return isUncOrDevicePath(decoded2) ? "" : decoded2;
  }
  if (/^[a-zA-Z]:[\\/]/.test(rest) || /^[a-zA-Z]:$/.test(rest)) {
    let decoded2 = safeDecodePercent(rest);
    return isUncOrDevicePath(decoded2) ? "" : decoded2;
  }
  let decoded = safeDecodePercent(rest);
  return isUncOrDevicePath(decoded) ? "" : decoded;
}
function isWindowsPath(p) {
  let s = (p || "").trim();
  return /^[a-zA-Z]:[\\/]/.test(s) || /^[a-zA-Z]:$/.test(s) || /^\\\\[^\\/]+[\\/][^\\/]+/.test(s);
}
function isAbsoluteLocalPath(p) {
  let s = (p || "").trim();
  return !s || isUncOrDevicePath(s) || isRemoteFileUri(s) ? !1 : s.startsWith("/") || /^[a-zA-Z]:(?:[\\/]|$)/.test(s);
}
function stripTrailingSeparators(p) {
  if (!p) return "";
  if (p === "/") return "/";
  if (/^[a-zA-Z]:[\\/]$/.test(p)) return p;
  let uncRoot = p.match(/^(\\\\[^\\/]+\\[^\\/]+)[\\/]*$/);
  return uncRoot ? uncRoot[1] : p.replace(/[\\/]+$/, "");
}
function pathBaseName(p) {
  let clean = stripTrailingSeparators((p || "").trim());
  if (!clean || clean === "/" || /^[a-zA-Z]:[\\/]?$/.test(clean)) return clean;
  let idx = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}
function pathDirName(p) {
  let clean = stripTrailingSeparators((p || "").trim());
  if (!clean) return "";
  if (clean === "/") return "/";
  if (/^[a-zA-Z]:[\\/]?$/.test(clean)) {
    let sep = clean.includes("\\") ? "\\" : "/";
    return `${clean.slice(0, 2)}${sep}`;
  }
  if (/^\\\\[^\\/]+\\[^\\/]+$/.test(clean))
    return clean;
  let idx = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  if (idx < 0) return ".";
  if (idx === 0) return "/";
  let prefix = clean.slice(0, idx);
  if (/^[a-zA-Z]:$/.test(prefix)) {
    let sep = clean[idx];
    return `${prefix}${sep}`;
  }
  return prefix;
}
function pathExtName(p) {
  let base = pathBaseName(p), dotIdx = base.lastIndexOf(".");
  return dotIdx <= 0 ? "" : base.slice(dotIdx);
}
function pathJoin(dir, child) {
  let sep = isWindowsPath(dir) && dir.includes("\\") ? "\\" : "/", base = dir.replace(/[\\/]+$/, ""), next = child.replace(/^[\\/]+/, "");
  return base ? `${base}${sep}${next}` : `${sep}${next}`;
}
function pathTailSegments(p, count = 2) {
  let clean = stripTrailingSeparators((p || "").trim());
  return clean ? clean.split(/[\\/]+/).filter(Boolean).slice(-count).join("/") : "";
}

// src/shared/timeRange.ts
var FIVE_HOURS_MS = 300 * 60 * 1e3;
function computeLocalPresetSinceMs(preset, nowMs = Date.now()) {
  if (preset === "all") return null;
  if (preset === "5h") return nowMs - FIVE_HOURS_MS;
  let d = new Date(nowMs);
  if (preset === "today")
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  let daysBack = preset === "7d" ? 6 : 29;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysBack).getTime();
}
function resolveTimeRangeBounds(query, nowMs = Date.now()) {
  let preset = query?.preset ?? "all", untilMs = typeof query?.untilMs == "number" && Number.isFinite(query.untilMs) && query.untilMs > 0 ? query.untilMs : nowMs;
  if (preset === "all")
    return { preset: "all", sinceMs: null, untilMs };
  let explicitSince = query?.sinceMs, sinceMs = typeof explicitSince == "number" && Number.isFinite(explicitSince) && explicitSince > 0 ? explicitSince : computeLocalPresetSinceMs(preset, untilMs);
  return { preset, sinceMs, untilMs };
}
function computePriorTimeRangeBounds(bounds) {
  if (bounds.preset === "all" || bounds.sinceMs === null)
    return null;
  if (bounds.preset === "5h")
    return {
      priorSinceMs: bounds.sinceMs - FIVE_HOURS_MS,
      priorUntilMs: bounds.sinceMs,
      label: "vs prior 5h"
    };
  let days, label;
  bounds.preset === "today" ? (days = 1, label = "vs yesterday") : bounds.preset === "7d" ? (days = 7, label = "vs prior 7d") : (days = 30, label = "vs prior 30d");
  let d = new Date(bounds.sinceMs);
  return {
    priorSinceMs: new Date(
      d.getFullYear(),
      d.getMonth(),
      d.getDate() - days
    ).getTime(),
    priorUntilMs: bounds.sinceMs,
    label
  };
}
var HOUR_MS = 3600 * 1e3, DAY_MS = 24 * HOUR_MS, SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec"
];
function localMidnightMs(ms) {
  let d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function localDayKey(ms) {
  let d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function formatMonthDay(ms) {
  let d = new Date(ms);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}
function formatMonthYear(ms) {
  let d = new Date(ms);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function formatClockHm(ms) {
  let d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function makeEmptyBucket(startMs, endMs, label, axisLabel) {
  return {
    startMs,
    endMs,
    label,
    axisLabel,
    totalTokens: 0,
    freshOutputTokens: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    chatCount: 0
  };
}
function applySparseAxisLabels(buckets, tickFormatter, strideOverride) {
  let n = buckets.length;
  if (n === 0) return;
  if (n <= 7) {
    for (let b of buckets)
      b.axisLabel = tickFormatter(b);
    return;
  }
  let stride = strideOverride ?? Math.max(2, Math.ceil((n - 1) / 4));
  for (let i = 0; i < n; i++) {
    let isEdge = i === 0 || i === n - 1, isTick = i % stride === 0 && n - 1 - i >= Math.max(2, Math.floor(stride / 2));
    buckets[i].axisLabel = isEdge || isTick ? tickFormatter(buckets[i]) : "";
  }
}
function buildBucketShells(steps, conversations, bounds) {
  let untilMs = Number.isFinite(bounds.untilMs) && bounds.untilMs > 0 ? bounds.untilMs : Date.now();
  if (bounds.preset === "5h") {
    let rawStart = bounds.sinceMs ?? untilMs - FIVE_HOURS_MS, windowStart = rawStart < untilMs ? rawStart : untilMs - FIVE_HOURS_MS, span = Math.max(1, (untilMs - windowStart) / 10), buckets2 = [];
    for (let i = 0; i < 10; i++) {
      let startMs = Math.round(windowStart + i * span), endMs = i === 9 ? untilMs : Math.round(windowStart + (i + 1) * span), label = `${formatClockHm(startMs)}\u2013${formatClockHm(endMs)}`, axisLabel = i === 0 || i === 3 || i === 6 || i === 9 ? formatClockHm(startMs) : "";
      buckets2.push(makeEmptyBucket(startMs, endMs, label, axisLabel));
    }
    return { granularity: "30m", peakBucketLabel: "Peak 30m", buckets: buckets2 };
  }
  if (bounds.preset === "today") {
    let dayStart = bounds.sinceMs ?? localMidnightMs(untilMs), startDate2 = new Date(dayStart), nextMidnightMs = new Date(
      startDate2.getFullYear(),
      startDate2.getMonth(),
      startDate2.getDate() + 1
    ).getTime(), observedSpanHours = Math.ceil(
      Math.max(0, Math.max(nextMidnightMs, untilMs) - dayStart) / HOUR_MS
    ), maxHours = Math.max(24, Math.min(25, observedSpanHours)), currentHour = Math.floor(Math.max(0, untilMs - dayStart) / HOUR_MS), count2 = Math.min(maxHours, Math.max(6, currentHour + 1)), buckets2 = [];
    for (let i = 0; i < count2; i++) {
      let startMs = dayStart + i * HOUR_MS, endMs = dayStart + (i + 1) * HOUR_MS, label = `${formatClockHm(startMs)}\u2013${formatClockHm(endMs)}`;
      buckets2.push(makeEmptyBucket(startMs, endMs, label, ""));
    }
    let stride = count2 <= 8 ? 2 : count2 <= 14 ? 3 : 4;
    return applySparseAxisLabels(buckets2, (b) => formatClockHm(b.startMs), stride), { granularity: "hour", peakBucketLabel: "Peak hour", buckets: buckets2 };
  }
  if (bounds.preset === "7d") {
    let startBase = new Date(
      bounds.sinceMs ?? computeLocalPresetSinceMs("7d", untilMs) ?? localMidnightMs(untilMs)
    ), y = startBase.getFullYear(), m = startBase.getMonth(), d = startBase.getDate(), buckets2 = [];
    for (let i = 0; i < 7; i++) {
      let startMs = new Date(y, m, d + i).getTime(), endMs = new Date(y, m, d + i + 1).getTime(), label = formatMonthDay(startMs);
      buckets2.push(makeEmptyBucket(startMs, endMs, label, label));
    }
    return { granularity: "day", peakBucketLabel: "Peak day", buckets: buckets2 };
  }
  if (bounds.preset === "30d") {
    let startBase = new Date(
      bounds.sinceMs ?? computeLocalPresetSinceMs("30d", untilMs) ?? localMidnightMs(untilMs)
    ), y = startBase.getFullYear(), m = startBase.getMonth(), d = startBase.getDate(), buckets2 = [];
    for (let i = 0; i < 30; i++) {
      let startMs = new Date(y, m, d + i).getTime(), endMs = new Date(y, m, d + i + 1).getTime(), label = formatMonthDay(startMs), axisLabel = i === 0 || i === 7 || i === 14 || i === 21 || i === 29 ? label : "";
      buckets2.push(makeEmptyBucket(startMs, endMs, label, axisLabel));
    }
    return { granularity: "day", peakBucketLabel: "Peak day", buckets: buckets2 };
  }
  let earliestMs = Number.POSITIVE_INFINITY;
  for (let s of steps)
    s.createdAtMs > 0 && s.createdAtMs <= untilMs && s.createdAtMs < earliestMs && (earliestMs = s.createdAtMs);
  for (let c of conversations) {
    let candidate = c.startedAtMs > 0 ? c.startedAtMs : c.endedAtMs;
    candidate > 0 && candidate <= untilMs && candidate < earliestMs && (earliestMs = candidate);
  }
  let u = new Date(untilMs);
  if (!Number.isFinite(earliestMs)) {
    let buckets2 = [];
    for (let i = 0; i < 7; i++) {
      let startMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - (6 - i)).getTime(), endMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - (5 - i)).getTime(), label = formatMonthDay(startMs);
      buckets2.push(makeEmptyBucket(startMs, endMs, label, label));
    }
    return { granularity: "day", peakBucketLabel: "Peak day", buckets: buckets2 };
  }
  let endMid = localMidnightMs(untilMs), startMid = localMidnightMs(earliestMs), daySpan = Math.max(1, Math.round((endMid - startMid) / DAY_MS) + 1);
  if (daySpan <= 30) {
    let count2 = Math.min(30, Math.max(7, daySpan)), buckets2 = [];
    for (let i = 0; i < count2; i++) {
      let offset = count2 - 1 - i, startMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - offset).getTime(), endMs = new Date(u.getFullYear(), u.getMonth(), u.getDate() - offset + 1).getTime(), label = formatMonthDay(startMs);
      buckets2.push(makeEmptyBucket(startMs, endMs, label, ""));
    }
    return applySparseAxisLabels(buckets2, (b) => b.label, count2 >= 24 ? 7 : void 0), { granularity: "day", peakBucketLabel: "Peak day", buckets: buckets2 };
  }
  if (daySpan <= 180) {
    let startDate2 = new Date(startMid), dowMondayZero = (startDate2.getDay() + 6) % 7, baseY = startDate2.getFullYear(), baseM = startDate2.getMonth(), baseD = startDate2.getDate() - dowMondayZero, rawBuckets = [];
    for (let w = 0; w < 60; w++) {
      let startMs = new Date(baseY, baseM, baseD + w * 7).getTime();
      if (startMs > endMid) break;
      let endMs = new Date(baseY, baseM, baseD + (w + 1) * 7).getTime(), label = `${formatMonthDay(startMs)}\u2013${formatMonthDay(endMs - 1)}`;
      rawBuckets.push(makeEmptyBucket(startMs, endMs, label, ""));
    }
    let buckets2 = rawBuckets.length > 30 ? rawBuckets.slice(-30) : rawBuckets;
    return applySparseAxisLabels(buckets2, (b) => formatMonthDay(b.startMs)), { granularity: "week", peakBucketLabel: "Peak week", buckets: buckets2 };
  }
  let startDate = new Date(startMid), totalMonths = (u.getFullYear() - startDate.getFullYear()) * 12 + (u.getMonth() - startDate.getMonth()) + 1, count = Math.min(30, Math.max(1, totalMonths)), buckets = [];
  for (let i = 0; i < count; i++) {
    let mOffset = count - 1 - i, startMs = new Date(u.getFullYear(), u.getMonth() - mOffset, 1).getTime(), endMs = new Date(u.getFullYear(), u.getMonth() - mOffset + 1, 1).getTime(), label = formatMonthYear(startMs);
    buckets.push(makeEmptyBucket(startMs, endMs, label, ""));
  }
  return applySparseAxisLabels(buckets, (b) => formatMonthYear(b.startMs)), { granularity: "month", peakBucketLabel: "Peak month", buckets };
}
function findBucketIndex(buckets, ts) {
  if (buckets.length === 0 || !Number.isFinite(ts) || ts <= 0 || ts < buckets[0].startMs) return -1;
  let lastIdx = buckets.length - 1;
  for (let i = 0; i < lastIdx; i++)
    if (ts >= buckets[i].startMs && ts < buckets[i].endMs) return i;
  return ts >= buckets[lastIdx].startMs && ts <= buckets[lastIdx].endMs ? lastIdx : -1;
}
function buildActivitySeries(steps, conversations, bounds, options) {
  let { granularity, peakBucketLabel, buckets } = buildBucketShells(
    steps,
    conversations,
    bounds
  ), includeHostBreakdown = !!options?.includeHostBreakdown, normalizeHost = (id) => typeof id == "string" && id.trim() || LOCAL_HOST_ID, bucketChatSets = buckets.map(() => /* @__PURE__ */ new Set()), bucketHostMaps = includeHostBreakdown ? buckets.map(() => /* @__PURE__ */ new Map()) : [], bucketHostChatSets = includeHostBreakdown ? buckets.map(() => /* @__PURE__ */ new Map()) : [], windowHostTotals = /* @__PURE__ */ new Map(), windowHostChatSets = /* @__PURE__ */ new Map(), recordHostTokens = (idx, hostId, input, cacheRead, output) => {
    if (!includeHostBreakdown) return;
    let total = input + cacheRead + output, freshOut = input + output, entry = bucketHostMaps[idx].get(hostId);
    entry || (entry = {
      hostId,
      totalTokens: 0,
      freshOutputTokens: 0,
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      chatCount: 0
    }, bucketHostMaps[idx].set(hostId, entry)), entry.inputTokens += input, entry.cacheReadTokens += cacheRead, entry.outputTokens += output, entry.freshOutputTokens += freshOut, entry.totalTokens += total;
    let win = windowHostTotals.get(hostId);
    win || (win = { totalTokens: 0, freshOutputTokens: 0 }, windowHostTotals.set(hostId, win)), win.totalTokens += total, win.freshOutputTokens += freshOut;
  }, recordHostChat = (idx, hostId, conversationId) => {
    if (!includeHostBreakdown || !conversationId) return;
    let bucketChats = bucketHostChatSets[idx].get(hostId);
    bucketChats || (bucketChats = /* @__PURE__ */ new Set(), bucketHostChatSets[idx].set(hostId, bucketChats)), bucketChats.add(conversationId);
    let winChats = windowHostChatSets.get(hostId);
    winChats || (winChats = /* @__PURE__ */ new Set(), windowHostChatSets.set(hostId, winChats)), winChats.add(conversationId);
  }, activeDayKeys = /* @__PURE__ */ new Set(), convIdsWithAnyStep = /* @__PURE__ */ new Set(), convIdsWithWindowStep = /* @__PURE__ */ new Set();
  for (let s of steps) {
    let hasValidTs = Number.isFinite(s.createdAtMs) && s.createdAtMs > 0;
    s.conversationId && hasValidTs && convIdsWithAnyStep.add(s.conversationId);
    let idx = findBucketIndex(buckets, s.createdAtMs);
    if (idx < 0) continue;
    let bucket = buckets[idx], input = Math.max(0, Number(s.inputTokens) || 0), cacheRead = Math.max(0, Number(s.cacheReadTokens) || 0), output = Math.max(0, Number(s.outputTokens) || 0);
    bucket.inputTokens += input, bucket.cacheReadTokens += cacheRead, bucket.outputTokens += output, bucket.freshOutputTokens += input + output, bucket.totalTokens += input + cacheRead + output;
    let hostId = includeHostBreakdown ? normalizeHost(s.hostId) : LOCAL_HOST_ID;
    recordHostTokens(idx, hostId, input, cacheRead, output), s.conversationId && (bucketChatSets[idx].add(s.conversationId), convIdsWithWindowStep.add(s.conversationId), recordHostChat(idx, hostId, s.conversationId)), activeDayKeys.add(localDayKey(s.createdAtMs));
  }
  for (let conv of conversations) {
    if (convIdsWithWindowStep.has(conv.conversationId)) continue;
    let ts = conv.endedAtMs > 0 ? conv.endedAtMs : conv.startedAtMs, idx = findBucketIndex(buckets, ts);
    if (idx < 0) continue;
    let hostId = includeHostBreakdown ? normalizeHost(conv.hostId) : LOCAL_HOST_ID;
    if (bucketChatSets[idx].add(conv.conversationId), recordHostChat(idx, hostId, conv.conversationId), activeDayKeys.add(localDayKey(ts)), conv.hasTokenTelemetry && !convIdsWithAnyStep.has(conv.conversationId)) {
      let bucket = buckets[idx], input = Math.max(0, Number(conv.inputTokens) || 0), cacheRead = Math.max(0, Number(conv.cacheReadTokens) || 0), output = Math.max(0, Number(conv.outputTokens) || 0);
      bucket.inputTokens += input, bucket.cacheReadTokens += cacheRead, bucket.outputTokens += output, bucket.freshOutputTokens += input + output, bucket.totalTokens += input + cacheRead + output, recordHostTokens(idx, hostId, input, cacheRead, output);
    }
  }
  let peakBucketTokens = 0, peakBucketDate = null;
  for (let i = 0; i < buckets.length; i++) {
    if (buckets[i].chatCount = bucketChatSets[i].size, includeHostBreakdown) {
      let hostMap = bucketHostMaps[i], chatMap = bucketHostChatSets[i], hostIds = /* @__PURE__ */ new Set([...hostMap.keys(), ...chatMap.keys()]);
      if (hostIds.size > 0) {
        let byHost = {};
        for (let hid of hostIds) {
          let stats = hostMap.get(hid) ?? {
            hostId: hid,
            totalTokens: 0,
            freshOutputTokens: 0,
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            chatCount: 0
          }, chatCount = chatMap.get(hid)?.size ?? 0;
          (stats.totalTokens > 0 || chatCount > 0) && (byHost[hid] = { ...stats, chatCount });
        }
        Object.keys(byHost).length > 0 && (buckets[i].byHost = byHost);
      }
    }
    buckets[i].totalTokens > peakBucketTokens && (peakBucketTokens = buckets[i].totalTokens, peakBucketDate = buckets[i].label);
  }
  let hosts;
  if (includeHostBreakdown) {
    let labelById = /* @__PURE__ */ new Map(), knownOrdered = [], seen = /* @__PURE__ */ new Set();
    for (let kh of options?.knownHosts ?? []) {
      let id = normalizeHost(kh.hostId);
      labelById.has(id) || labelById.set(id, kh.label?.trim() || formatHostLabel(id)), seen.has(id) || (seen.add(id), knownOrdered.push(id));
    }
    let observedIds = /* @__PURE__ */ new Set([
      ...windowHostTotals.keys(),
      ...windowHostChatSets.keys()
    ]), extraObserved = Array.from(observedIds).filter((id) => !seen.has(id)).sort((a, b) => a.localeCompare(b)), allOrdered = [...knownOrdered, ...extraObserved];
    hosts = (allOrdered.includes(LOCAL_HOST_ID) ? [LOCAL_HOST_ID, ...allOrdered.filter((id) => id !== LOCAL_HOST_ID)] : allOrdered).map((hostId) => {
      let totals = windowHostTotals.get(hostId);
      return {
        hostId,
        label: labelById.get(hostId) ?? formatHostLabel(hostId),
        totalTokens: totals?.totalTokens ?? 0,
        freshOutputTokens: totals?.freshOutputTokens ?? 0,
        chatCount: windowHostChatSets.get(hostId)?.size ?? 0
      };
    });
  }
  let rootCandidates = conversations.filter((c) => !c.isSubagent), longestPool = rootCandidates.length > 0 ? rootCandidates : conversations, longestChatActiveMs = 0, longestChatTitle = null, longestChatId = null;
  for (let c of longestPool) {
    let activeMs = Math.max(0, Number(c.activeMs) || 0);
    activeMs > longestChatActiveMs && (longestChatActiveMs = activeMs, longestChatId = c.conversationId, longestChatTitle = c.title?.trim() || c.conversationId.slice(0, 8));
  }
  return {
    granularity,
    peakBucketLabel,
    peakBucketTokens,
    peakBucketDate,
    longestChatActiveMs,
    longestChatTitle,
    longestChatId,
    activeDays: activeDayKeys.size,
    buckets,
    ...hosts ? { hosts } : {}
  };
}

// src/server/antigravityDb.ts
import fs2 from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

// src/server/transcriptParser.ts
import fs from "node:fs";
import readline from "node:readline";

// src/shared/redact.ts
function stripControlAndAnsi(input) {
  return input ? input.replace(/\x1b\][\s\S]*?(?:\x07|\x1b\\)/g, "").replace(/\x1b(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g, "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, "") : "";
}
function redactSecrets(input) {
  return input ? input.replace(/(https?:\/\/)([^/\s:@]+:[^/\s@]+)@/gi, "$1[REDACTED]@").replace(/\b((?:Bearer|Basic)\s+)[A-Za-z0-9._~+/=-]{12,}/gi, "$1[REDACTED]").replace(
    /\b(?:AIza[0-9A-Za-z_-]{20,}|ya29\.[0-9A-Za-z_-]{20,}|sk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g,
    "[REDACTED]"
  ).replace(
    /\b([A-Za-z0-9_]{0,64}?(?:API[_-]?KEY|SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE[_-]?KEY|ACCESS[_-]?KEY|AUTH[_-]?TOKEN|CLIENT[_-]?SECRET|SESSION[_-]?ID|COOKIE)[A-Za-z0-9_]{0,64})((?:["'])?\s*[=:]\s*)(?!(?:[0-9]+(?:\.[0-9]+)?|true|false|null)\b)("[^"\r\n]{0,512}"|'[^'\r\n]{0,512}'|[^\s"',;}\]]{1,512})/gi,
    (_m, k, sep, val) => val.startsWith('"') && val.endsWith('"') ? `${k}${sep}"[REDACTED]"` : `${k}${sep}[REDACTED]`
  ) : "";
}
function sanitizePreviewText(input, maxChars) {
  if (!input) return "";
  let bounded = maxChars !== void 0 && input.length > Math.max(4096, maxChars * 8) ? input.slice(0, Math.max(4096, maxChars * 8)) : input, cleaned = redactSecrets(stripControlAndAnsi(bounded)).replace(/\s+/g, " ").trim();
  return maxChars !== void 0 && maxChars > 3 && cleaned.length > maxChars ? cleaned.slice(0, maxChars - 3) + "..." : cleaned;
}

// src/shared/errorTriage.ts
var SANDBOX_EXPLANATION = "The command hit a Google Antigravity terminal sandbox filesystem or network boundary. Retry with BypassSandbox or adjust sandbox permissions if the access is intended.";
function explainToolError(errorText, _toolName) {
  let combined = (errorText || "").trim();
  return combined ? /plan mode is on|plan mode is read-only|exit_plan_mode/i.test(combined) ? {
    title: "Blocked by Plan Mode",
    explanation: "Plan mode is read-only, so file-editing and mutating tool calls are denied until the plan is finished and exit_plan_mode is called. Usually benign if the agent recovered on the next step.",
    isAntigravityInternal: !0
  } : /denied by pre-tool hook|blocked by .*hook|pre_tool_use/i.test(combined) ? {
    title: "Blocked by pre-tool hook",
    explanation: "A configured pre-tool hook rejected this tool call based on workspace policy or safety rules. Check the hook message for which rule triggered.",
    isAntigravityInternal: !0
  } : /\bsandbox\b|operation not permitted|read-only file system|bypasssandbox|network access.*disabled/i.test(
    combined
  ) ? {
    title: "Blocked by sandbox",
    explanation: SANDBOX_EXPLANATION,
    isAntigravityInternal: !0
  } : /target.*not found|could not find.*target|no match found|multiple occurrences|file has been modified|whitespace mismatch/i.test(
    combined
  ) ? {
    title: "Edit target mismatch",
    explanation: "The edit target text did not uniquely match the current file contents. Usually a harmless one-off that self-recovers after re-reading the file.",
    isAntigravityInternal: !0
  } : /\b(?:command not found|not recognized as|unknown option|unknown flag|unrecognized option|invalid argument|usage:)\b/i.test(
    combined
  ) ? {
    title: "Missing command or invalid flag",
    explanation: "A CLI binary is missing from PATH or was invoked with an unrecognized flag or subcommand. Verify the tool is installed and check whether skill instructions pass outdated CLI flags."
  } : /\b(?:401|403|unauthorized|unauthenticated|forbidden|sign in|login|token expired|permission denied|eacces|eperm)\b/i.test(
    combined
  ) ? {
    title: "Authentication or permission denied",
    explanation: "Authentication or permissions blocked the call. Reconnect the plugin account in Plugins Manager, refresh expired credentials, or verify file and sandbox permissions."
  } : /\b(?:enoent|no such file|does not exist|not found|cannot find)\b/i.test(
    combined
  ) ? {
    title: "File or path not found",
    explanation: "The referenced file, directory, or resource path does not exist. Ignore if it was a guessed path that recovered on the next step; fix broken references if it recurs."
  } : /\b(?:timeout|timed out|econnrefused|enotfound|socket hang up|502|503|network|mcp.*closed|transport closed)\b/i.test(
    combined
  ) ? {
    title: "Connection or timeout error",
    explanation: "A network request, local server, or MCP backend timed out or refused the connection. Verify the target service is running and reachable."
  } : /\b(?:429|rate limit|too many requests|quota exceeded|resource_exhausted)\b/i.test(
    combined
  ) ? {
    title: "Rate limit or quota reached",
    explanation: "The upstream API or model rejected the request due to rate limiting or quota exhaustion. Wait briefly before retrying or switch models/accounts."
  } : /Command exited with code [1-9]\d*/i.test(combined) ? {
    title: "Command exited with non-zero status",
    explanation: "The shell command returned a non-zero exit code. Often expected during TDD test runs or validation checks; inspect the output if it did not self-recover."
  } : null : null;
}
function clip(text, max) {
  let t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  let sliced = t.slice(0, max), lastSpace = sliced.lastIndexOf(" ");
  return `${(lastSpace > max * 0.5 ? sliced.slice(0, lastSpace) : sliced).trim()}\u2026`;
}
function lines(text) {
  return text.replace(/\r\n?/g, `
`).split(`
`).map((l) => l.trim()).filter(Boolean);
}
var MAX_SEARCH_QUERY_CHARS = 420;
function clipSearchQuery(text, max = MAX_SEARCH_QUERY_CHARS) {
  let t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  let sliced = t.slice(0, max), lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > max * 0.5 ? sliced.slice(0, lastSpace) : sliced).trim();
}
function sanitizeErrorForSearch(message) {
  let raw = (message || "").trim(), wasTruncated = /(?:\.{3}|…)$/.test(raw), cleaned = redactSecrets(raw).replace(/\[REDACTED\]+\]*/g, " ").replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, " ").replace(
    /(?:\/Users\/|\/home\/|\/private\/|\/var\/|\/tmp\/)[^\s"'`<>:;,)]*?((?:\.git|node_modules)\/[^\s"'`<>:;,)]+)/g,
    "$1"
  ).replace(
    /\b[A-Za-z]:\\[^\s"'`<>:;,)]*?((?:\.git|node_modules)\\[^\s"'`<>:;,)]+)/g,
    "$1"
  ).replace(/(?:\/Users\/|\/home\/|\/private\/|\/var\/|\/tmp\/)[^\s"'`<>:;,)]+/g, " ").replace(/\b[A-Za-z]:\\[^\s"'`<>:;,)]+/g, " ").replace(/(['"`])\s*\1/g, " ").replace(/\s+/g, " ").trim();
  if (wasTruncated) {
    cleaned = cleaned.replace(/(?:\.{3}|…)+$/, "").trim();
    let words = cleaned.split(/\s+/).filter(Boolean);
    words.length >= 5 && (words.pop(), cleaned = words.join(" "));
  }
  return clipSearchQuery(cleaned, MAX_SEARCH_QUERY_CHARS);
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function buildQuery(prefix, message) {
  let body = sanitizeErrorForSearch(message);
  if (body.split(" ").filter((w) => /[a-z]{2,}/i.test(w)).length < 2) return null;
  let p = prefix.trim(), combined = !p || !/\s/.test(p) && new RegExp(`\\b${escapeRegExp(p)}\\b`, "i").test(body) || new RegExp(`^${escapeRegExp(p)}\\b`, "i").test(body) ? body : `${p} ${body}`;
  return clipSearchQuery(combined, MAX_SEARCH_QUERY_CHARS);
}
var ANTIGRAVITY_SEARCH_PREFIX = "Google Antigravity";
function withAntigravitySearchContext(query, subContext) {
  if (!query) return null;
  let cleaned = query.trim();
  if (!cleaned) return null;
  /^antigravity\b/i.test(cleaned) && (cleaned = cleaned.replace(/^antigravity\s*/i, "").trim());
  let hasGoogleAntigravity = /\bgoogle\s+antigravity\b/i.test(cleaned), parts = [];
  return hasGoogleAntigravity || parts.push(ANTIGRAVITY_SEARCH_PREFIX), subContext && ((subContext === "sandbox" ? /\bsandbox\b/i : subContext === "MCP" ? /\bmcp\b/i : /\bpre-tool\s+hook\b/i).test(cleaned) || parts.push(subContext)), parts.length === 0 ? clipSearchQuery(cleaned, MAX_SEARCH_QUERY_CHARS) : clipSearchQuery(`${parts.join(" ")} ${cleaned}`, MAX_SEARCH_QUERY_CHARS);
}
function looksSearchable(line) {
  return /\b(?:E[A-Z]{3,}[A-Z0-9_]*|ERR_[A-Z0-9_]+|[A-Z]{2,5}-?\d{3,5}|[A-Z][a-zA-Z]+(?:Error|Exception))\b/.test(
    line
  ) || /^(?:fatal|panic|error):/i.test(line);
}
function looksSearchableToolError(text) {
  return looksSearchable(text) || /\b(?:401|403|404|408|409|422|429|500|502|503|504|unauthorized|unauthenticated|forbidden|rate limit|quota exceeded|resource_exhausted|token expired|invalid[_\s]+(?:grant|token|api[_\s]*key)|transport closed|connection refused|timed out|timeout|permission denied|operation not permitted)\b/i.test(
    text
  );
}
var WRAPPERS = /* @__PURE__ */ new Set(["sudo", "time", "env", "nohup", "exec", "npx", "bunx", "pnpx", "xargs"]), PASS_THROUGH = /* @__PURE__ */ new Set([
  "head",
  "tail",
  "tee",
  "sort",
  "uniq",
  "wc",
  "cat",
  "less",
  "more",
  "cut",
  "tr",
  "column",
  "fold",
  "nl",
  "sed",
  "awk",
  "jq"
]);
function stageWords(stage) {
  let words = stage.replace(/\d*>&\d+|\d*>>?\s*\S+|<\s*\S+/g, " ").split(/\s+/).filter(Boolean);
  for (; words.length > 0; ) {
    let w = words[0];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || WRAPPERS.has(w)) {
      words.shift();
      continue;
    }
    if ((w === "uv" || w === "poetry" || w === "pipenv") && words[1] === "run") {
      words.splice(0, 2);
      continue;
    }
    if ((w === "pnpm" || w === "yarn") && words[1] === "exec") {
      words.splice(0, 2);
      continue;
    }
    if (/^python[\d.]*$/.test(w) && words[1] === "-m" && words[2]) {
      words.splice(0, 2);
      continue;
    }
    break;
  }
  let head = words[0] ?? "";
  return { name: head.split(/[\\/]/).pop() ?? head, args: words.slice(1) };
}
function analyzeCommand(commandLine) {
  let segments = (commandLine || "").replace(/'[^']*'/g, "'Q'").replace(/"(?:\\.|[^"\\])*"/g, '"Q"').split(/&&|\|\||;|\n/).map((s) => s.trim()).filter(Boolean), segment = segments[segments.length - 1] ?? "";
  for (let i = segments.length - 1; i > 0; i--) {
    let { name } = stageWords(segments[i].split("|")[0]);
    if (["echo", "printf", "true", ":"].includes(name)) segment = segments[i - 1];
    else break;
  }
  let stages = segment.split("|").map((s) => s.trim()).filter(Boolean), first = stageWords(stages[0] ?? ""), last = stageWords(stages[stages.length - 1] ?? ""), primary = stages.length > 1 && PASS_THROUGH.has(last.name) ? first : last;
  return { name: primary.name, args: primary.args, lastStageName: last.name };
}
var GREP_FAMILY = /* @__PURE__ */ new Set(["grep", "egrep", "fgrep", "zgrep", "rg", "ag", "ack"]);
function isGrep(cmd) {
  return GREP_FAMILY.has(cmd.name) || cmd.name === "git" && cmd.args[0] === "grep";
}
function isTestCommand(cmd) {
  let [a0 = "", a1 = ""] = cmd.args;
  switch (cmd.name) {
    case "npm":
    case "yarn":
    case "pnpm":
    case "bun":
      return a0 === "test" || a0 === "t" || a0 === "run" && /^test/.test(a1) || /^test:/.test(a0);
    case "node":
    case "deno":
      return cmd.args.includes("--test") || a0 === "test";
    case "go":
    case "cargo":
    case "dotnet":
    case "mvn":
    case "gradle":
    case "gradlew":
    case "./gradlew":
    case "make":
      return /^(?:test|nextest|verify|check)$/.test(a0);
    case "jest":
    case "vitest":
    case "mocha":
    case "ava":
    case "tap":
    case "pytest":
    case "py.test":
    case "unittest":
    case "rspec":
    case "phpunit":
    case "ctest":
      return !0;
    case "playwright":
      return a0 === "test";
    default:
      return !1;
  }
}
function parseCommandResult(body) {
  let text = (body || "").replace(/\r\n?/g, `
`).trimStart(), m = text.match(/^Command exited with code (\d+)/);
  if (!m) return { exitCode: null, output: text };
  let idx = text.search(/Command output:\s*\n?/), output = idx >= 0 ? text.slice(idx).replace(/^Command output:\s*\n?/, "") : "";
  return { exitCode: Number(m[1]), output };
}
function hasCommandSandboxNotice(body) {
  let text = (body || "").replace(/\r\n?/g, `
`), idx = text.search(/Command output:\s*\n?/), preamble = idx >= 0 ? text.slice(0, idx) : text;
  return /\bsandbox errors?\b|\bbypasssandbox\b/i.test(preamble);
}
function extractTypeScript(output) {
  let re = /^(.*?)(?:\s*[-:]\s*)?error (TS\d+):\s*(.+)$/gm, hits = [], m;
  for (; (m = re.exec(output)) && hits.length < 50; )
    hits.push({ loc: m[1].trim(), code: m[2], msg: m[3].trim() });
  if (hits.length === 0) return null;
  let h = hits[0], more = hits.length > 1 ? ` (+${hits.length - 1} more)` : "";
  return {
    kind: "typescript",
    headline: `TypeScript ${h.code}: ${clip(h.msg, 130)}${more}`,
    detail: h.loc ? clip(h.loc, 160) : null,
    explanation: "The TypeScript compiler found type errors, so the build or test run stopped before running anything.",
    searchQuery: buildQuery("TypeScript", `error ${h.code}: ${h.msg}`)
  };
}
function extractEslint(output) {
  let m = output.match(/^\s*\d+:\d+\s+error\s+(.+?)\s{2,}(@?[\w/-]+)\s*$/m);
  if (!m) return null;
  let total = output.match(/✖\s*(\d+)\s+problems?/);
  return {
    kind: "eslint",
    headline: `ESLint ${m[2]}: ${clip(m[1], 120)}`,
    detail: total ? `${total[1]} problem(s) reported` : null,
    explanation: "The linter reported rule violations and exited with a failure code.",
    searchQuery: buildQuery(`eslint ${m[2]}`, m[1]) ?? `eslint ${m[2]}`
  };
}
function extractNpm(output) {
  let code = output.match(/npm (?:ERR!|error) code (\S+)/);
  if (!code) return null;
  let errLines = lines(output).map((l) => l.match(/^npm (?:ERR!|error)\s+(.+)$/)?.[1]?.trim()).filter(
    (l) => !!(l && /[a-z]{3,}/i.test(l) && !/^A complete log of this run/i.test(l))
  ), msg = errLines.find((l) => !/^code\b/i.test(l)), fullNpmMsg = errLines.slice(0, 4).join(" ");
  return {
    kind: "npm",
    headline: `npm error ${code[1]}${msg ? `: ${clip(msg, 120)}` : ""}`,
    detail: null,
    explanation: null,
    searchQuery: buildQuery("npm ERR!", fullNpmMsg || `code ${code[1]}`) ?? `npm error ${code[1]}`
  };
}
function extractPython(output) {
  if (!/Traceback \(most recent call last\)/.test(output)) return null;
  let all = lines(output).filter(
    (l) => /^[A-Za-z_][\w.]*(?:Error|Exception|Exit|Interrupt|Warning)\b(?::|$)/.test(l)
  ), last = all[all.length - 1];
  if (!last) return null;
  let [cls] = last.split(":");
  return {
    kind: "python",
    headline: clip(last, 150),
    detail: null,
    explanation: null,
    searchQuery: buildQuery("python", last) ?? `python ${cls}`
  };
}
function extractNode(output) {
  let m = output.match(
    /^(?:Uncaught\s+)?((?:[A-Z][a-zA-Z]*)?Error)(?: \[([A-Z0-9_]+)\])?:\s*(.+)$/m
  );
  if (!m) return null;
  let code = m[2] ?? output.match(/code:\s*'([A-Z0-9_]{4,})'/)?.[1] ?? null, fullLine = `${m[1]}${code ? ` [${code}]` : ""}: ${m[3]}`;
  return {
    kind: "runtime_error",
    headline: clip(fullLine, 150),
    detail: null,
    explanation: null,
    searchQuery: buildQuery("node", fullLine) ?? (code ? `node ${code}` : null)
  };
}
function extractGit(output) {
  let m = output.match(/^(fatal|error):\s*(.+)$/m);
  return m ? {
    kind: "git",
    headline: `git ${m[1]}: ${clip(m[2], 130)}`,
    detail: null,
    explanation: null,
    searchQuery: buildQuery("", `git ${m[1]}: ${m[2]}`)
  } : null;
}
var NODE_TEST_NAME = /^✖ (?!failing tests:)(.+?)(?: \([\d.]+m?s\))?$/, JEST_TEST_NAME = /^✕ (.+?)(?: \(\d+ ?m?s\))?$/, PYTEST_NAME = /^FAILED (\S+)/, GO_TEST_NAME = /^--- FAIL: (\S+)/;
function extractTestFailures(output) {
  let count = output.match(/^ℹ fail (\d+)/m)?.[1] ?? output.match(/Tests:\s+(\d+) failed/)?.[1] ?? output.match(/Tests\s+(\d+) failed/)?.[1] ?? output.match(/=+ .*?\b(\d+) failed/)?.[1] ?? output.match(/^\s*(\d+) failing\b/m)?.[1] ?? output.match(/test result: FAILED\. \d+ passed; (\d+) failed/)?.[1] ?? null, names = [];
  for (let l of lines(output)) {
    let name = l.match(NODE_TEST_NAME)?.[1] ?? l.match(JEST_TEST_NAME)?.[1] ?? l.match(PYTEST_NAME)?.[1] ?? l.match(GO_TEST_NAME)?.[1];
    if (name && !names.includes(name) && names.push(name), names.length >= 3) break;
  }
  if (count === null && names.length === 0) return null;
  let n = count !== null ? Number(count) : names.length;
  return count !== null && n === 0 ? null : {
    kind: "tests_failed",
    headline: `${n} test${n === 1 ? "" : "s"} failed`,
    detail: names.length > 0 ? clip(names.join(" \xB7 "), 220) : null,
    explanation: "The test run finished but some tests failed. During test-driven development this is often deliberate (the test is written before the fix); check whether a later run passes.",
    searchQuery: null
  };
}
var SIGNAL_LINE = /\b(?:error|errors|fatal|failed|failure|exception|panic|denied|not permitted|permission|cannot|could not|couldn't|unable to|not found|no such file|traceback|invalid)\b/i, NOT_A_SIGNAL = /\b0 (?:errors?|failures?|failed)\b|\bno errors?\b|^\s*#|^\d+:\s/i;
function extractGeneric(output, cmdName) {
  let signal = lines(output).find((l) => SIGNAL_LINE.test(l) && !NOT_A_SIGNAL.test(l));
  return signal ? {
    kind: "command_failed",
    headline: clip(signal, 150),
    detail: null,
    explanation: null,
    searchQuery: looksSearchable(signal) ? buildQuery(cmdName, signal) : null
  } : null;
}
var SHELL_EXIT = {
  124: {
    headline: "Timed out",
    explanation: "The command was stopped because it ran longer than its time limit."
  },
  126: {
    headline: "Not executable (permission denied)",
    explanation: "The file exists but could not be executed \u2014 usually a missing execute permission."
  },
  127: {
    headline: "Command not found",
    explanation: "The shell could not find this program. It is not installed or not on PATH in this environment."
  },
  130: {
    headline: "Interrupted",
    explanation: "The command was cancelled (Ctrl-C / SIGINT) before it finished."
  },
  137: {
    headline: "Killed",
    explanation: "The process was force-killed (SIGKILL), most often because it ran out of memory or was stopped externally."
  },
  139: {
    headline: "Crashed (segmentation fault)",
    explanation: "The program crashed on an invalid memory access."
  },
  143: {
    headline: "Terminated",
    explanation: "The process was asked to stop (SIGTERM), e.g. by a timeout or cancellation."
  }
}, CURL_EXIT = {
  6: "Could not resolve host",
  7: "Could not connect to server",
  22: "Server returned an HTTP error (4xx/5xx)",
  28: "Request timed out",
  35: "TLS/SSL handshake failed",
  52: "Server sent an empty reply",
  56: "Connection was reset",
  60: "TLS certificate could not be verified"
};
function expected(kind, headline, explanation, detail = null) {
  return { verdict: "expected", kind, headline, detail, explanation, searchQuery: null };
}
var SANDBOX_OUTPUT_SIGNAL = /\bsandbox(?:-exec)?\b|operation not permitted|\beperm\b|read-only file system|\berofs\b|\bbypasssandbox\b|network access.*disabled/i, PERMISSION_OUTPUT_SIGNAL = /\b(?:permission denied|eacces)\b/i, SANDBOX_RELATED_FAILURE_SIGNAL = /\b(?:permission denied|eacces|enotfound|eai_again|econnrefused|enetunreach|ehostunreach|could not resolve host|could not connect|unable to access|network is unreachable|temporary failure in name resolution|failed to connect|unable to create|cannot create|cannot open|access denied|forbidden)\b/i, ANTIGRAVITY_CLI_NAMES = /* @__PURE__ */ new Set(["agy", "antigravity", "gemini-api"]);
function triageCommandFailure(commandLine, exitCode, output, options) {
  if (exitCode === 0) return null;
  let cmd = analyzeCommand(commandLine), out = (output || "").replace(/\r\n?/g, `
`), hasOutput = out.trim().length > 0, name = cmd.name || "command", outputLooksBroken = lines(out).some((l) => SIGNAL_LINE.test(l) && !NOT_A_SIGNAL.test(l));
  if (exitCode === 1 && !outputLooksBroken) {
    if (isGrep(cmd) || GREP_FAMILY.has(cmd.lastStageName) && !hasOutput)
      return expected(
        "no_match",
        "No matches found",
        `${GREP_FAMILY.has(cmd.lastStageName) ? cmd.lastStageName : name} exits with code 1 when nothing matches the pattern. This is a normal result, not a failure.`
      );
    if (["diff", "cmp", "colordiff"].includes(name) || name === "git" && cmd.args[0] === "diff" && cmd.args.some((a) => a === "--exit-code" || a === "--quiet"))
      return expected(
        "differences",
        "Differences found",
        `${name === "git" ? "git diff" : name} exits with code 1 when the inputs differ. This is a normal result, not a failure.`
      );
    if (["test", "[", "[["].includes(name))
      return expected("condition_false", "Condition was false", "A shell test evaluated to false. This is a normal result, not a failure.");
    if (["which", "pgrep", "pidof", "hash", "type"].includes(name) || name === "command" && /^-[vV]$/.test(cmd.args[0] ?? ""))
      return expected(
        "probe_not_found",
        "Not found (availability check)",
        "The agent was checking whether something exists or is running, and it was not. This is a normal answer to the check."
      );
  }
  let explicitSandboxOutput = SANDBOX_OUTPUT_SIGNAL.test(out), isCurlNetworkExit = name === "curl" && (exitCode === 6 || exitCode === 7), isSandboxBlock = explicitSandboxOutput || !!options?.hasSandboxNotice && (exitCode === 126 || isCurlNetworkExit || SANDBOX_RELATED_FAILURE_SIGNAL.test(out)), isPermissionBlock = !isSandboxBlock && (exitCode === 126 || PERMISSION_OUTPUT_SIGNAL.test(out)), isAntigravityCli = ANTIGRAVITY_CLI_NAMES.has(name.toLowerCase()) || /\bantigravity\b/i.test(out), cleanedRawBody = !!(options?.rawBody && hasCommandSandboxNotice(options.rawBody)) ? sanitizeErrorForSearch(options.rawBody) : "", conciseFullBodyQuery = cleanedRawBody && cleanedRawBody.length <= 390 ? buildQuery(name, options.rawBody) : null, decorateCommandTriage = (result, fallbackSignal) => {
    if (!isSandboxBlock && !isPermissionBlock && !isAntigravityCli)
      return result;
    let baseQuery = conciseFullBodyQuery ?? result.searchQuery ?? (fallbackSignal ? buildQuery(name, fallbackSignal) : null) ?? buildQuery(name, result.headline), searchQuery = withAntigravitySearchContext(
      baseQuery,
      isSandboxBlock ? "sandbox" : void 0
    );
    return {
      ...result,
      explanation: isSandboxBlock ? result.explanation ?? SANDBOX_EXPLANATION : result.explanation,
      searchQuery
    };
  }, shell = SHELL_EXIT[exitCode];
  if (shell && !(explicitSandboxOutput && (exitCode === 126 || exitCode === 127))) {
    let missing = exitCode === 127 ? out.match(/(\S+): (?:command )?not found/)?.[1] : null, signalLine = lines(out)[0];
    return decorateCommandTriage(
      {
        verdict: "error",
        kind: `exit_${exitCode}`,
        headline: missing ? `Command not found: ${missing}` : `${shell.headline} (${name})`,
        detail: null,
        explanation: isSandboxBlock ? SANDBOX_EXPLANATION : shell.explanation,
        searchQuery: null
      },
      signalLine
    );
  }
  if (name === "curl" && CURL_EXIT[exitCode])
    return decorateCommandTriage({
      verdict: "error",
      kind: "curl",
      headline: `curl: ${CURL_EXIT[exitCode]}`,
      detail: null,
      explanation: null,
      searchQuery: null
    });
  let extracted = extractTypeScript(out) ?? (isTestCommand(cmd) ? extractTestFailures(out) : null) ?? extractEslint(out) ?? extractNpm(out) ?? extractPython(out) ?? (name === "git" ? extractGit(out) : null) ?? extractNode(out) ?? extractGeneric(out, name);
  if (extracted)
    return ["typescript", "eslint", "tests_failed"].includes(extracted.kind) && !explicitSandboxOutput && !PERMISSION_OUTPUT_SIGNAL.test(out) ? { verdict: "error", ...extracted } : decorateCommandTriage({ verdict: "error", ...extracted });
  let tail = lines(out).slice(-2).join(" \xB7 ");
  return decorateCommandTriage(
    {
      verdict: "error",
      kind: "command_failed",
      headline: `${name} exited with code ${exitCode}`,
      detail: tail ? clip(tail, 200) : null,
      explanation: null,
      searchQuery: null
    },
    tail || void 0
  );
}
function sentenceHead(text) {
  let m = text.match(/^(.{8,160}?[.!?])(?:\s|$)/);
  return m ? { headline: m[1], rest: text.slice(m[1].length).trim() } : { headline: clip(text, 150), rest: "" };
}
function mcpErrorText(body) {
  let t = body.trim();
  if (!t.startsWith("{")) return null;
  try {
    return (JSON.parse(t).content ?? []).map((c) => typeof c?.text == "string" ? c.text : "").join(" ").trim() || null;
  } catch {
    return null;
  }
}
function triageToolFailure(toolName, body, options) {
  let text = (mcpErrorText(body) ?? body ?? "").replace(/\s+/g, " ").trim(), prev = "";
  for (; text !== prev; )
    prev = text, text = text.replace(/^encountered error in (?:step|tool) execution\s*:\s*/i, "").trim();
  if (!text)
    return {
      verdict: "error",
      kind: "tool_error",
      headline: "Tool returned an error",
      detail: null,
      explanation: null,
      searchQuery: null
    };
  let known = explainToolError(text, toolName), hook = text.match(/^tool call denied by pre-tool hook\s*:\s*/i), body2 = hook ? text.slice(hook[0].length) : text, { headline, rest } = sentenceHead(body2), isMcpTool = !!options?.mcpServer || toolName.startsWith("mcp_") || toolName === "call_mcp_tool" || toolName === "list_resources" || toolName === "read_resource", rawServer = options?.mcpServer ?? (toolName.startsWith("mcp_") ? toolName.slice(4).split("_")[0] : ""), mcpServerLabel = rawServer && rawServer.toLowerCase() !== "mcp" ? rawServer.split("_")[0] : "";
  if (known?.isAntigravityInternal) {
    let internalSearchQuery = null;
    if (known.title === "Blocked by sandbox") {
      let toolPrefix = isMcpTool ? mcpServerLabel : toolName;
      internalSearchQuery = withAntigravitySearchContext(
        buildQuery(toolPrefix, text) ?? (`${toolPrefix} operation not permitted`.trim() || "operation not permitted"),
        "sandbox"
      );
    } else known.title === "Blocked by pre-tool hook" ? internalSearchQuery = withAntigravitySearchContext(
      buildQuery("", text) ?? "denied",
      "pre-tool hook"
    ) : known.title === "Blocked by Plan Mode" && (internalSearchQuery = withAntigravitySearchContext(
      buildQuery("", text) ?? "Plan mode read-only"
    ));
    return {
      verdict: "error",
      kind: `internal_${known.title.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "")}`,
      headline: hook ? `Blocked by hook: ${headline}` : headline,
      detail: rest ? clip(rest, 220) : null,
      explanation: known.explanation,
      searchQuery: internalSearchQuery,
      internal: !0
    };
  }
  let isMissingLocalPath = !isMcpTool && known?.title === "File or path not found", prefix = isMcpTool ? mcpServerLabel : toolName, baseQuery = !isMissingLocalPath && looksSearchableToolError(text) ? buildQuery(prefix, text) : null;
  return {
    verdict: "error",
    kind: "tool_error",
    headline,
    detail: rest ? clip(rest, 220) : null,
    explanation: known?.explanation ?? null,
    searchQuery: withAntigravitySearchContext(baseQuery, isMcpTool ? "MCP" : void 0)
  };
}
var EXPECTED_FAILURE_TAKE = /\b(?:as expected|fails? as expected|expected (?:to )?fail(?:ure|ing|s)?|(?:this|that|the) (?:failure|error) is expected|red phase|failing test first|tests? (?:should|to) fail first)\b/i;
function applyAgentTake(triage, agentTake) {
  return !agentTake || triage.verdict !== "error" || !["tests_failed", "command_failed"].includes(triage.kind) || !EXPECTED_FAILURE_TAKE.test(agentTake) ? triage : {
    ...triage,
    verdict: "expected",
    explanation: "The agent's next message says this failure was expected (for example, a test written before the fix)."
  };
}

// src/server/transcriptParser.ts
function isIdleWaitTool(toolName) {
  return toolName === "swarm_wait";
}
function isSwarmBoardTool(toolName) {
  return toolName === "read_board" || toolName === "post_board" || toolName === "swarm_post" || toolName === "swarm_wait";
}
function extractUnavailableModelError(errorText) {
  if (!errorText || typeof errorText != "string") return null;
  let bounded = errorText.slice(0, 600), patterns = [
    /(?:no capacity available|not found|not available|no longer available|deprecated|retired|unsupported|unavailable)\s+(?:for\s+)?model\s+[`"']?([a-z0-9][a-z0-9._-]{2,80})[`"']?/i,
    /models\/([a-z0-9][a-z0-9._-]{2,80})\s+(?:is\s+)?(?:not found|deprecated|retired|no longer available|not supported|unavailable)/i,
    /model\s+[`"']?([a-z0-9][a-z0-9._-]{2,80})[`"']?\s+(?:is\s+)?(?:not found|does not exist|has been deprecated|is deprecated|retired|no longer available|is unavailable|not supported)/i
  ];
  for (let re of patterns) {
    let match = bounded.match(re);
    if (match && match[1]) {
      let model = match[1].trim().toLowerCase();
      if (!model || model === "unknown" || model === "auto") continue;
      return {
        model,
        reason: sanitizePreviewText(bounded, 120)
      };
    }
  }
  return null;
}
function parseTimestampMs(raw) {
  if (!raw || typeof raw != "string") return null;
  let trimmed = raw.trim();
  if (!trimmed) return null;
  let ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}
function unwrapStringValue(val) {
  if (typeof val != "string") return val;
  let trimmed = val.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("{") && trimmed.endsWith("}") || trimmed.startsWith("[") && trimmed.endsWith("]"))
    try {
      return JSON.parse(trimmed);
    } catch {
      return val;
    }
  return val;
}
function normalizeArgs(rawArgs) {
  let unwrapped = unwrapStringValue(rawArgs);
  if (!unwrapped || typeof unwrapped != "object" || Array.isArray(unwrapped))
    return unwrapped != null ? { value: unwrapped } : {};
  let out = {};
  for (let [k, v] of Object.entries(unwrapped))
    out[k] = unwrapStringValue(v);
  return out;
}
function normalizeModelSelectionLabel(rawLabel) {
  let cleaned = rawLabel.trim().replace(/[.,;:]+$/, "").trim();
  if (!cleaned || /^(?:none|auto|default|unknown)$/i.test(cleaned))
    return null;
  let lower = cleaned.toLowerCase();
  return lower.startsWith("gemini") ? lower.replace(/[^a-z0-9.]+/g, "-").replace(/(?<!\d)\.|\.(?!\d)/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || null : lower.replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || null;
}
function extractModelSelectionFromUserInput(content) {
  if (!content) return { found: !1, model: null };
  let blockRe = /<USER_SETTINGS_CHANGE>([\s\S]*?)<\/USER_SETTINGS_CHANGE>/gi, settingRe = /changed setting `Model Selection` from [^\r\n`]+? to ([^\r\n<]+?)(?=\.(?:\s|$|<)|\r?\n|<|$)/gi, found = !1, model = null, blockMatch;
  for (; (blockMatch = blockRe.exec(content)) !== null; ) {
    let block = blockMatch[1];
    settingRe.lastIndex = 0;
    let match;
    for (; (match = settingRe.exec(block)) !== null; )
      found = !0, model = normalizeModelSelectionLabel(match[1]);
  }
  return { found, model };
}
function extractUserRequest(content) {
  let text = content, reqMatch = content.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
  reqMatch ? text = reqMatch[1].trim() : text = content.trim();
  let slashCommand = null, slashMatch = text.match(/^(\/[a-zA-Z][a-zA-Z0-9_-]*)(?:\s|$)/);
  if (slashMatch)
    slashCommand = slashMatch[1];
  else {
    let metaSlash = content.match(/(\/[a-zA-Z][a-zA-Z0-9_-]*)\s+is a \[Slash Command\]/);
    metaSlash && (slashCommand = metaSlash[1]);
  }
  return { promptText: text, slashCommand };
}
function makePreview(text, maxLen) {
  return sanitizePreviewText(text, maxLen);
}
function extractGenericHeaders(content) {
  let lines2 = content.split(/\r?\n/), createdAtMs = null, completedAtMs = null, bodyStartLine = 0, limit = Math.min(lines2.length, 8);
  for (let i = 0; i < limit; i++) {
    let line = lines2[i].trim();
    if (line.startsWith("Created At:")) {
      let parsed = parseTimestampMs(line.slice(11));
      parsed !== null && createdAtMs === null && (createdAtMs = parsed), bodyStartLine = i + 1;
      continue;
    }
    if (line.startsWith("Completed At:")) {
      let parsed = parseTimestampMs(line.slice(13));
      parsed !== null && completedAtMs === null && (completedAtMs = parsed), bodyStartLine = i + 1;
      continue;
    }
    if (line === "") {
      bodyStartLine === i && (bodyStartLine = i + 1);
      continue;
    }
    break;
  }
  let body = lines2.slice(bodyStartLine).join(`
`);
  return { createdAtMs, completedAtMs, body };
}
function previewAgentText(content, thinking) {
  let pick = [content, thinking].map((v) => typeof v == "string" ? v.replace(/\s+/g, " ").trim() : "").find((v) => v.length >= 15);
  if (!pick) return null;
  let clean = sanitizePreviewText(pick, 600).replace(/[*_`#>]+/g, "").trim(), sentences = clean.match(/[^.!?]+[.!?]+(?:\s|$)/g), kept = sentences ? sentences.slice(0, 2).filter((s, i) => i === 0 || s.trim().length >= 12) : null, head = kept ? kept.join("").trim() : clean;
  return head.length > 260 ? `${head.slice(0, 257).trimEnd()}...` : head || null;
}
function detectToolError(status, body) {
  if (status === "ERROR")
    return {
      isError: !0,
      errorPreview: makePreview(body || "Step status ERROR", 500)
    };
  let trimmed = body.trimStart(), firstLine = trimmed.split(/\r?\n/, 1)[0] ?? "", exitCodeMatch = firstLine.match(/^Command exited with code (\d+)/);
  return exitCodeMatch ? Number(exitCodeMatch[1]) !== 0 ? { isError: !0, errorPreview: makePreview(trimmed, 500) } : { isError: !1, errorPreview: null } : /^Encountered error in (?:tool|step) execution/.test(firstLine) ? { isError: !0, errorPreview: makePreview(trimmed, 500) } : /^isError:\s*true\b/.test(firstLine) || isJsonErrorResult(trimmed) ? { isError: !0, errorPreview: makePreview(trimmed, 500) } : { isError: !1, errorPreview: null };
}
function isJsonErrorResult(trimmed) {
  if (!trimmed.startsWith("{") || !/"isError"\s*:\s*true/.test(trimmed))
    return !1;
  try {
    let parsed = JSON.parse(trimmed);
    return parsed !== null && typeof parsed == "object" && parsed.isError === !0;
  } catch {
    return /^\{\s*"isError"\s*:\s*true/.test(trimmed);
  }
}
var skillFrontmatterCache = /* @__PURE__ */ new Map();
function extractYamlName(text) {
  let fmMatch = text.match(/^(?:\d+:\s*)?---\s*\r?\n([\s\S]*?)\r?\n(?:\d+:\s*)?---/), nameMatch = (fmMatch ? fmMatch[1] : text.slice(0, 600)).match(/(?:^|\n)\s*(?:\d+:\s*)?name:\s*["']?([a-zA-Z0-9_.-]+)["']?/);
  return nameMatch ? nameMatch[1].trim() : null;
}
function lookupCanonicalSkillName(skillRootDir) {
  if (skillFrontmatterCache.has(skillRootDir))
    return skillFrontmatterCache.get(skillRootDir) ?? null;
  let skillMdPath = `${skillRootDir}/SKILL.md`, resolved = null;
  try {
    if (fs.existsSync(skillMdPath) && fs.statSync(skillMdPath).isFile()) {
      let content = fs.readFileSync(skillMdPath, "utf8");
      resolved = extractYamlName(content);
    }
  } catch {
    resolved = null;
  }
  return skillFrontmatterCache.set(skillRootDir, resolved), resolved;
}
function extractSkillMetadata(targetPath, body) {
  let norm = targetPath.replace(/\\/g, "/"), skillPlugin = null, pluginMatch = norm.match(/\/(?:builtin\/)?plugins\/([^/]+)\//);
  pluginMatch ? skillPlugin = pluginMatch[1] : norm.includes("/builtin/skills/") && (skillPlugin = "builtin");
  let skillDirMatch = norm.match(/^(.*\/skills\/([^/]+))\//), skillName = skillDirMatch ? skillDirMatch[2] : null;
  if (/\/SKILL\.md$/i.test(norm)) {
    let parsedName = extractYamlName(body);
    parsedName && (skillName = parsedName, skillDirMatch && skillFrontmatterCache.set(skillDirMatch[1], parsedName));
  } else if (skillDirMatch) {
    let canonical = lookupCanonicalSkillName(skillDirMatch[1]);
    canonical && (skillName = canonical);
  }
  return { skillName, skillPlugin };
}
function extractPathFromArgs(args) {
  let candidates = [
    args.Path,
    args.TargetFile,
    args.AbsolutePath,
    args.ScriptPath,
    args.path,
    args.file_path,
    args.uri,
    args.Cwd
  ];
  for (let c of candidates)
    if (typeof c == "string") {
      let trimmed = c.trim();
      if (!trimmed || isUnsafeRemotePath(trimmed)) continue;
      let unwrapped = unwrapFileUri(trimmed);
      if (unwrapped && !isUnsafeRemotePath(unwrapped) && isAbsoluteLocalPath(unwrapped))
        return unwrapped;
    }
  return null;
}
function extractCommandPathHints(cmd) {
  let posixMatches = cmd.match(/\/[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)+/g) ?? [], winMatches = cmd.match(/[a-zA-Z]:[\\/][a-zA-Z0-9_.\-\\/]+/g) ?? [], combined = [...posixMatches, ...winMatches];
  return combined.length > 0 ? Array.from(new Set(combined)) : [];
}
var EXPLICIT_CONV_UUID_RE = /(?:conversationId|conversation_id|conversation:\/\/)["'\s:=]+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi, BARE_UUID_RE = /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i;
function extractSwarmWorkerRoleFromLine(line, baseName, index, isMulti) {
  let ignored = /* @__PURE__ */ new Set(["added", "worker", "workers", "with", "id", "conv", "conversation"]), beforeConvMatch = line.match(
    /\b([a-z0-9][a-z0-9_-]{0,23})\s*(?:[:(\-]|->)?\s*(?:conversationId|conversation_id|conversation:\/\/)/i
  );
  if (beforeConvMatch && !ignored.has(beforeConvMatch[1].toLowerCase()))
    return beforeConvMatch[1];
  let workerNameMatch = line.match(/\bworker\s+([a-z0-9][a-z0-9_-]{0,23})\b/i);
  return workerNameMatch && !ignored.has(workerNameMatch[1].toLowerCase()) ? workerNameMatch[1] : baseName ? isMulti ? `${baseName}-${index + 1}` : baseName : null;
}
function extractChildConversationLinks(toolName, args, body) {
  if (!body) return [];
  if (toolName === "invoke_subagent") {
    let role = typeof args.Role == "string" && args.Role.trim() ? args.Role.trim() : null, typeName = typeof args.TypeName == "string" && args.TypeName.trim() ? args.TypeName.trim() : "subagent";
    EXPLICIT_CONV_UUID_RE.lastIndex = 0;
    let explicitMatch = EXPLICIT_CONV_UUID_RE.exec(body);
    if (explicitMatch?.[1])
      return [{ conversationId: explicitMatch[1], role, typeName }];
    let bareMatch = body.match(BARE_UUID_RE);
    return bareMatch?.[1] ? [{ conversationId: bareMatch[1], role, typeName }] : [];
  }
  if (toolName === "swarm") {
    let action = typeof args.action == "string" ? args.action.trim().toLowerCase() : "";
    if (action !== "" && action !== "add")
      return [];
    let baseName = typeof args.name == "string" && args.name.trim() ? args.name.trim() : "", nArg = typeof args.n == "number" ? args.n : 1, tasksArg = Array.isArray(args.tasks) ? args.tasks : [], seen = /* @__PURE__ */ new Set(), rawMatches = [];
    for (let line of body.split(/\r?\n/)) {
      EXPLICIT_CONV_UUID_RE.lastIndex = 0;
      let m;
      for (; (m = EXPLICIT_CONV_UUID_RE.exec(line)) !== null; ) {
        let uuid = m[1];
        !uuid || seen.has(uuid) || (seen.add(uuid), rawMatches.push({ uuid, line }));
      }
    }
    let isMulti = rawMatches.length > 1 || nArg > 1 || tasksArg.length > 0;
    return rawMatches.map((entry, idx) => ({
      conversationId: entry.uuid,
      role: extractSwarmWorkerRoleFromLine(entry.line, baseName, idx, isMulti),
      typeName: "swarm"
    }));
  }
  if (toolName === "run_workflow") {
    let seen = /* @__PURE__ */ new Set(), links = [];
    EXPLICIT_CONV_UUID_RE.lastIndex = 0;
    let m;
    for (; (m = EXPLICIT_CONV_UUID_RE.exec(body)) !== null; ) {
      let uuid = m[1];
      !uuid || seen.has(uuid) || (seen.add(uuid), links.push({ conversationId: uuid, role: null, typeName: "run_workflow" }));
    }
    return links;
  }
  return [];
}
function classifyTool(toolName, args, body) {
  let targetPath = extractPathFromArgs(args), category = "other", mcpServer = null, skillName = null, skillPlugin = null, childConversationId = null, childConversationIds = [], childLinks = [], commandPathHints = [], normTarget = targetPath ? targetPath.replace(/\\/g, "/") : null;
  if (targetPath && normTarget && (toolName === "read_file" || toolName === "view_file") && (/\/SKILL\.md$/i.test(normTarget) || /\/skills\/[^/]+\//i.test(normTarget))) {
    let skillMeta = extractSkillMetadata(targetPath, body);
    skillMeta.skillName && (category = "skill", skillName = skillMeta.skillName, skillPlugin = skillMeta.skillPlugin);
  }
  let swarmAction = toolName === "swarm" && typeof args.action == "string" ? args.action.trim().toLowerCase() : "", isSwarmSpawn = toolName === "swarm" && (swarmAction === "add" || swarmAction === "");
  if (category !== "skill")
    if (toolName === "call_mcp_tool")
      category = "mcp", mcpServer = typeof args.ServerName == "string" ? args.ServerName : "mcp";
    else if (toolName.startsWith("mcp_"))
      category = "mcp", mcpServer = toolName.slice(4).split("_")[0] || "mcp";
    else if (toolName === "invoke_subagent" || isSwarmSpawn || toolName === "run_workflow")
      category = "subagent", childLinks = extractChildConversationLinks(toolName, args, body), childConversationIds = childLinks.map((l) => l.conversationId), childConversationId = childConversationIds[0] ?? null;
    else if (toolName === "swarm")
      category = "other";
    else if (toolName === "run_command") {
      category = "command";
      let cmd = typeof args.CommandLine == "string" ? args.CommandLine : "";
      commandPathHints = extractCommandPathHints(cmd);
    } else toolName === "read_file" || toolName === "view_file" || toolName === "list_dir" || toolName === "read_resource" ? category = "file_read" : toolName === "edit_file" || toolName === "write_file" || toolName === "replace_file_content" || toolName === "multi_replace_file_content" ? category = "file_write" : toolName === "search_web" || toolName === "grep_search" || toolName === "find_by_name" ? category = "search" : toolName.startsWith("browser_") && (category = "browser");
  let argsPreview = "";
  if (toolName === "run_command" && typeof args.CommandLine == "string")
    argsPreview = makePreview(args.CommandLine, 160);
  else if (toolName === "invoke_subagent") {
    let typeName = typeof args.TypeName == "string" ? args.TypeName : "subagent", role = typeof args.Role == "string" ? args.Role : "";
    argsPreview = `Type: ${typeName}${role ? ` | Role: ${role}` : ""}`;
  } else if (toolName === "swarm") {
    let name = typeof args.name == "string" && args.name.trim() ? args.name.trim() : "";
    if (isSwarmSpawn) {
      let nCount = typeof args.n == "number" && args.n > 1 ? args.n : 0, tasksCount = Array.isArray(args.tasks) && args.tasks.length > 0 ? args.tasks.length : 0, multiCount = Math.max(nCount, tasksCount, childLinks.length);
      multiCount > 1 || tasksCount > 0 ? argsPreview = `Type: swarm | Role: ${name || "worker"} (${multiCount || 1} workers)` : argsPreview = `Type: swarm${name ? ` | Role: ${name}` : ""}`;
    } else {
      let parts = [`Action: ${swarmAction}`];
      name && parts.push(`Worker: ${name}`), typeof args.model == "string" && args.model.trim() && parts.push(`Model: ${args.model.trim()}`), typeof args.title == "string" && args.title.trim() && parts.push(`Title: ${makePreview(args.title.trim(), 60)}`), argsPreview = parts.join(" | ");
    }
  } else toolName === "call_mcp_tool" ? argsPreview = `${String(args.ServerName ?? "")}/${String(args.ToolName ?? "")}` : targetPath ? argsPreview = targetPath : typeof args.query == "string" ? argsPreview = makePreview(args.query, 140) : argsPreview = makePreview(JSON.stringify(args), 140);
  return {
    category,
    mcpServer,
    skillName,
    skillPlugin,
    targetPath,
    childConversationId,
    childConversationIds,
    childLinks,
    argsPreview,
    commandPathHints
  };
}
async function parseTranscriptFile(transcriptPath, conversationId) {
  let turns = [], plannerSteps = [], plannerTexts = [], toolCalls = [], candidatePaths = [], modelsSet = /* @__PURE__ */ new Set(), slashSet = /* @__PURE__ */ new Set(), pendingQueue = [], currentTurnIndex = -1, minTs = Number.POSITIVE_INFINITY, maxTs = 0, hasTokenTelemetry = !1, firstSystemMessage = null, activeSelectedModel = null, hasCoordinatorSignal = !1, explicitSwarmWorkerTag = !1, hasBoardTools = !1, swarmTitle = null, unavailableByModel = /* @__PURE__ */ new Map(), recordSwarmToolSignals = (toolName, args, classified) => {
    toolName === "swarm" && (hasCoordinatorSignal = !0, (typeof args.action == "string" ? args.action.trim().toLowerCase() : "") === "title" && typeof args.title == "string" && args.title.trim() && (swarmTitle = makePreview(args.title.trim(), 80))), isSwarmBoardTool(toolName) && (hasBoardTools = !0), classified.skillName === "swarm_pane" ? hasCoordinatorSignal = !0 : classified.skillName === "swarm_monitor" && (explicitSwarmWorkerTag = !0), classified.targetPath && /\/\.system_generated\/swarm\/plan\.json$/i.test(
      classified.targetPath.replace(/\\/g, "/")
    ) && (hasCoordinatorSignal = !0);
  }, flushPendingTools = () => {
    for (; pendingQueue.length > 0; ) {
      let pending = pendingQueue.shift(), classified = classifyTool(pending.toolName, pending.args, "");
      recordSwarmToolSignals(pending.toolName, pending.args, classified), classified.targetPath && candidatePaths.push(classified.targetPath);
      for (let hint of classified.commandPathHints) candidatePaths.push(hint);
      toolCalls.push({
        stepIndex: pending.plannerStepIndex,
        plannerStepIndex: pending.plannerStepIndex,
        turnIndex: pending.turnIndex,
        toolCallId: pending.toolCallId,
        toolName: pending.toolName,
        category: classified.category,
        mcpServer: classified.mcpServer,
        skillName: classified.skillName,
        skillPlugin: classified.skillPlugin,
        targetPath: classified.targetPath,
        childConversationId: classified.childConversationId,
        childConversationIds: classified.childConversationIds,
        childLinks: classified.childLinks,
        startedAtMs: pending.plannerCreatedAtMs,
        completedAtMs: null,
        durationMs: 0,
        argsPreview: classified.argsPreview,
        commandPathHints: classified.commandPathHints,
        resultBytes: 0,
        estResultTokens: 0,
        isError: !1,
        errorPreview: null,
        exitCode: null,
        errorTriage: null,
        agentTake: null
      });
    }
  }, stream = fs.createReadStream(transcriptPath, { encoding: "utf8" }), rl = readline.createInterface({ input: stream, crlfDelay: 1 / 0 });
  for await (let line of rl) {
    let trimmed = line.trim();
    if (!trimmed) continue;
    let raw;
    try {
      raw = JSON.parse(trimmed);
    } catch {
      continue;
    }
    let stepIndex = typeof raw.step_index == "number" ? raw.step_index : 0, stepCreatedAtMs = parseTimestampMs(raw.created_at) ?? 0;
    if (stepCreatedAtMs > 0 && (stepCreatedAtMs < minTs && (minTs = stepCreatedAtMs), stepCreatedAtMs > maxTs && (maxTs = stepCreatedAtMs)), raw.type === "SYSTEM_MESSAGE") {
      typeof raw.content == "string" && (firstSystemMessage === null && raw.content.trim() && (firstSystemMessage = raw.content), (/<swarm_worker>/i.test(raw.content) || /\bswarm_monitor\b/i.test(raw.content)) && (explicitSwarmWorkerTag = !0));
      continue;
    }
    if (raw.type === "ERROR_MESSAGE") {
      let errText = typeof raw.error == "string" ? raw.error : typeof raw.content == "string" ? raw.content : "", extracted = extractUnavailableModelError(errText);
      if (extracted) {
        let existing = unavailableByModel.get(extracted.model);
        (!existing || stepCreatedAtMs >= existing.tsMs) && unavailableByModel.set(extracted.model, {
          model: extracted.model,
          tsMs: stepCreatedAtMs,
          reason: extracted.reason
        });
      }
      continue;
    }
    if (raw.type === "USER_INPUT") {
      flushPendingTools(), currentTurnIndex += 1;
      let content = typeof raw.content == "string" ? raw.content : "", sel = extractModelSelectionFromUserInput(content);
      sel.found && (activeSelectedModel = sel.model);
      let { promptText, slashCommand } = extractUserRequest(content);
      slashCommand && (slashSet.add(slashCommand), slashCommand.toLowerCase() === "/swarm" && (hasCoordinatorSignal = !0)), turns.push({
        turnIndex: currentTurnIndex,
        stepIndex,
        createdAtMs: stepCreatedAtMs,
        promptText,
        promptPreview: makePreview(promptText || "(empty prompt)", 140),
        promptBytes: Buffer.byteLength(promptText, "utf8"),
        slashCommand
      });
      continue;
    }
    if (raw.type === "PLANNER_RESPONSE") {
      flushPendingTools(), currentTurnIndex < 0 && (currentTurnIndex = 0, turns.push({
        turnIndex: 0,
        stepIndex: 0,
        createdAtMs: stepCreatedAtMs,
        promptText: "(implicit start)",
        promptPreview: "(implicit start)",
        promptBytes: 0,
        slashCommand: null
      }));
      let rawModel = typeof raw.model == "string" && raw.model.trim() ? raw.model.trim() : null, model = rawModel ?? activeSelectedModel ?? "unknown", modelSource = rawModel ? "transcript" : activeSelectedModel ? "settings_change" : "unknown";
      model !== "unknown" && modelsSet.add(model), (Object.prototype.hasOwnProperty.call(raw, "input_tokens") || Object.prototype.hasOwnProperty.call(raw, "cache_read_tokens") || Object.prototype.hasOwnProperty.call(raw, "output_tokens")) && (hasTokenTelemetry = !0);
      let inputTokens = Number(raw.input_tokens ?? 0), cacheReadTokens = Number(raw.cache_read_tokens ?? 0), outputTokens = Number(raw.output_tokens ?? 0), totalContextTokens = inputTokens + cacheReadTokens, calls = Array.isArray(raw.tool_calls) ? raw.tool_calls : [];
      plannerSteps.push({
        stepIndex,
        turnIndex: currentTurnIndex,
        model,
        modelSource,
        createdAtMs: stepCreatedAtMs,
        thinkingChars: typeof raw.thinking == "string" ? raw.thinking.length : 0,
        contentChars: typeof raw.content == "string" ? raw.content.length : 0,
        inputTokens,
        cacheReadTokens,
        outputTokens,
        totalContextTokens,
        toolCallCount: calls.length,
        status: typeof raw.status == "string" ? raw.status : "DONE"
      }), plannerTexts.push({
        stepIndex,
        turnIndex: currentTurnIndex,
        text: previewAgentText(raw.content, raw.thinking)
      });
      for (let tc of calls) {
        let toolName = typeof tc?.name == "string" && tc.name.trim() ? tc.name.trim() : "unknown_tool";
        pendingQueue.push({
          plannerStepIndex: stepIndex,
          turnIndex: currentTurnIndex,
          plannerCreatedAtMs: stepCreatedAtMs,
          toolCallId: typeof tc?.id == "string" ? tc.id : null,
          toolName,
          args: normalizeArgs(tc?.args)
        });
      }
      continue;
    }
    if (raw.type === "GENERIC" && raw.source === "MODEL" && pendingQueue.length > 0) {
      let pending = pendingQueue.shift(), content = typeof raw.content == "string" ? raw.content : "", { createdAtMs, completedAtMs, body } = extractGenericHeaders(content), startedAtMs2 = createdAtMs ?? (stepCreatedAtMs || pending.plannerCreatedAtMs), endMs = completedAtMs ?? startedAtMs2, durationMs = completedAtMs !== null && startedAtMs2 !== null ? Math.max(0, completedAtMs - startedAtMs2) : 0;
      endMs > maxTs && (maxTs = endMs), startedAtMs2 > 0 && startedAtMs2 < minTs && (minTs = startedAtMs2);
      let resultBytes = Buffer.byteLength(body, "utf8"), estResultTokens = Math.ceil(resultBytes / 4), { isError: baseIsError, errorPreview: basePreview } = detectToolError(
        raw.status,
        body
      ), classified = classifyTool(pending.toolName, pending.args, body);
      recordSwarmToolSignals(pending.toolName, pending.args, classified);
      let { exitCode, output: commandOutput } = parseCommandResult(body), errorTriage = null;
      if (exitCode !== null && exitCode !== 0) {
        let commandLine = typeof pending.args.CommandLine == "string" ? pending.args.CommandLine : "";
        errorTriage = triageCommandFailure(commandLine, exitCode, commandOutput, {
          hasSandboxNotice: hasCommandSandboxNotice(body),
          rawBody: body
        });
      } else baseIsError && (errorTriage = triageToolFailure(pending.toolName, body, {
        mcpServer: classified.mcpServer
      }));
      let isError = errorTriage ? errorTriage.verdict === "error" : baseIsError, errorPreview = errorTriage ? basePreview ?? makePreview(body, 500) : basePreview;
      classified.targetPath && candidatePaths.push(classified.targetPath);
      for (let hint of classified.commandPathHints) candidatePaths.push(hint);
      toolCalls.push({
        stepIndex,
        plannerStepIndex: pending.plannerStepIndex,
        turnIndex: pending.turnIndex,
        toolCallId: pending.toolCallId,
        toolName: pending.toolName,
        category: classified.category,
        mcpServer: classified.mcpServer,
        skillName: classified.skillName,
        skillPlugin: classified.skillPlugin,
        targetPath: classified.targetPath,
        childConversationId: classified.childConversationId,
        childConversationIds: classified.childConversationIds,
        childLinks: classified.childLinks,
        startedAtMs: startedAtMs2,
        completedAtMs: endMs,
        durationMs,
        argsPreview: classified.argsPreview,
        commandPathHints: classified.commandPathHints,
        resultBytes,
        estResultTokens,
        isError,
        errorPreview: isError ? errorPreview : null,
        exitCode,
        errorTriage,
        agentTake: null,
        // Kept until the post-pass decides (agent take may downgrade to expected).
        ...errorTriage ? { rawErrorPreview: errorPreview } : {}
      });
    }
  }
  flushPendingTools();
  for (let tc of toolCalls) {
    let withRaw = tc, rawPreview = withRaw.rawErrorPreview ?? null;
    if (delete withRaw.rawErrorPreview, !tc.errorTriage) continue;
    let next = plannerTexts.filter((p) => p.turnIndex === tc.turnIndex && p.stepIndex > tc.stepIndex).slice(0, 3).find((p) => p.text);
    tc.agentTake = next?.text ?? null, tc.errorTriage = applyAgentTake(tc.errorTriage, tc.agentTake), tc.isError = tc.errorTriage.verdict === "error", tc.errorPreview = tc.isError ? rawPreview : null;
  }
  let firstPrompt = turns.find((t) => t.promptText && t.promptText !== "(implicit start)"), hasExplicitUserPrompt = !!firstPrompt, title = conversationId.slice(0, 8);
  if (firstPrompt) {
    let cleaned = firstPrompt.promptText.replace(/^\/[a-zA-Z0-9_-]+\s*/, "").trim();
    title = makePreview(cleaned || firstPrompt.promptText, 76);
  }
  let systemTaskPreview = null;
  if (!hasExplicitUserPrompt && firstSystemMessage) {
    let cleanedSys = firstSystemMessage.replace(/The following is a <SYSTEM_MESSAGE>[\s\S]*?pay attention to\./gi, " ").replace(/<\/?[A-Z_]+>/g, " ").replace(/\[Notice\][\s\S]*$/gi, " ").replace(/\s+/g, " ").trim();
    cleanedSys.length >= 4 && (systemTaskPreview = makePreview(cleanedSys, 60));
  }
  let startedAtMs = Number.isFinite(minTs) ? minTs : 0, endedAtMs = maxTs >= startedAtMs ? maxTs : startedAtMs, detectedSwarmRole = explicitSwarmWorkerTag ? "worker" : hasCoordinatorSignal ? "coordinator" : hasBoardTools ? "worker" : null;
  return {
    conversationId,
    transcriptPath,
    title,
    hasExplicitUserPrompt,
    systemTaskPreview,
    hasTokenTelemetry,
    startedAtMs,
    endedAtMs,
    models: Array.from(modelsSet),
    slashCommands: Array.from(slashSet),
    turns,
    plannerSteps,
    toolCalls,
    candidatePaths,
    modelUnavailableErrors: Array.from(unavailableByModel.values()),
    detectedSwarmRole,
    swarmTitle
  };
}

// src/server/antigravityDb.ts
function loadDatabaseSync() {
  let req = createRequire(import.meta.url), origEmit = process.emitWarning;
  process.emitWarning = ((warning, ...args) => {
    let msg = typeof warning == "string" ? warning : warning?.message ?? "";
    if (!((typeof args[0] == "string" ? args[0] : args[0]?.type ?? warning?.name ?? "") === "ExperimentalWarning" && /sqlite/i.test(msg)))
      return origEmit.call(process, warning, ...args);
  });
  try {
    return req("node:sqlite").DatabaseSync;
  } finally {
    process.emitWarning = origEmit;
  }
}
var DatabaseSync = loadDatabaseSync(), READ_TIMEOUT_MS = 250, MAX_PROTO_STRING_BYTES = 300, MAX_PROTO_DEPTH = 6, DEFAULT_AUTO_COMPACT_WINDOW = 1048576, UTF8_DECODER = new TextDecoder("utf-8", { fatal: !0 }), CONTROL_CHAR_RE2 = /[\u0000-\u001F\u007F-\u009F]/;
function readVarint(buf, offset) {
  let result = 0n, shift = 0n, pos = offset;
  for (; pos < buf.length; ) {
    let byte = buf[pos++];
    if (result |= BigInt(byte & 127) << shift, (byte & 128) === 0)
      return { value: result, nextOffset: pos };
    if (shift += 7n, shift > 63n)
      return null;
  }
  return null;
}
function parseProto(buf, depth = 0) {
  if (depth > MAX_PROTO_DEPTH || buf.length === 0)
    return [];
  let fields = [], offset = 0;
  for (; offset < buf.length; ) {
    let keyRes = readVarint(buf, offset);
    if (!keyRes) break;
    let wireType = Number(keyRes.value & 7n), tagBig = keyRes.value >> 3n;
    if (tagBig <= 0n || tagBig > 536870911n) break;
    let tag = Number(tagBig);
    if (offset = keyRes.nextOffset, wireType === 0) {
      let valRes = readVarint(buf, offset);
      if (!valRes) break;
      offset = valRes.nextOffset;
      let val = valRes.value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(valRes.value) : valRes.value;
      fields.push({ tag, type: "varint", val });
    } else if (wireType === 1) {
      if (offset + 8 > buf.length) break;
      offset += 8;
    } else if (wireType === 2) {
      let lenRes = readVarint(buf, offset);
      if (!lenRes || lenRes.value > BigInt(buf.length - lenRes.nextOffset)) break;
      let len = Number(lenRes.value), start = lenRes.nextOffset, slice = buf.subarray(start, start + len);
      offset = start + len;
      let decodedString = null;
      if (slice.length > 0 && slice.length < MAX_PROTO_STRING_BYTES)
        try {
          let text = UTF8_DECODER.decode(slice);
          CONTROL_CHAR_RE2.test(text) || (decodedString = text);
        } catch {
        }
      decodedString !== null ? fields.push({ tag, type: "string", val: decodedString }) : depth < MAX_PROTO_DEPTH && fields.push({ tag, type: "message", val: parseProto(slice, depth + 1) });
    } else if (wireType === 5) {
      if (offset + 4 > buf.length) break;
      offset += 4;
    } else
      break;
  }
  return fields;
}
function findFirstMessage(fields, tag) {
  for (let field of fields)
    if (field.tag === tag && field.type === "message" && Array.isArray(field.val))
      return field.val;
  return null;
}
function findFirstString(fields, tag) {
  for (let field of fields)
    if (field.tag === tag && field.type === "string" && typeof field.val == "string") {
      let trimmed = field.val.trim();
      if (trimmed) return trimmed;
    }
  return null;
}
function findFirstVarintNumber(fields, tag) {
  for (let field of fields)
    if (field.tag === tag && field.type === "varint") {
      if (typeof field.val == "number" && Number.isFinite(field.val))
        return field.val;
      if (typeof field.val == "bigint" && field.val <= BigInt(Number.MAX_SAFE_INTEGER))
        return Number(field.val);
    }
  return null;
}
function extractSubagentRoleFromRawSummary(raw) {
  if (!raw || raw.length === 0) return null;
  let root = parseProto(raw);
  for (let f17 of root)
    if (!(f17.tag !== 17 || f17.type !== "message" || !Array.isArray(f17.val)))
      for (let f8 of f17.val) {
        if (f8.tag !== 8 || f8.type !== "message" || !Array.isArray(f8.val)) continue;
        let role = findFirstString(f8.val, 2);
        if (role) return role;
      }
  return null;
}
function withReadOnlyDb(dbPath, fallback, fn) {
  if (!dbPath || !fs2.existsSync(dbPath))
    return fallback;
  let db = null;
  try {
    return db = new DatabaseSync(dbPath, { readOnly: !0, timeout: READ_TIMEOUT_MS }), fn(db);
  } catch {
    return fallback;
  } finally {
    if (db)
      try {
        db.close();
      } catch {
      }
  }
}
function getTableColumns(db, tableName) {
  let rows = db.prepare(`PRAGMA table_info(${tableName})`).all(), cols = /* @__PURE__ */ new Set();
  for (let row of rows)
    typeof row.name == "string" && row.name && cols.add(row.name);
  return cols;
}
function parseTimestampMs2(raw) {
  if (typeof raw == "number")
    return !Number.isFinite(raw) || raw <= 0 ? 0 : raw < 1e12 ? Math.round(raw * 1e3) : Math.round(raw);
  if (typeof raw == "string") {
    let trimmed = raw.trim();
    if (!trimmed) return 0;
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      let n = Number(trimmed);
      return !Number.isFinite(n) || n <= 0 ? 0 : n < 1e12 ? Math.round(n * 1e3) : Math.round(n);
    }
    let parsed = Date.parse(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}
function normalizeWorkspaceUris(candidates, normalizeWorkspacePath) {
  let out = [], seen = /* @__PURE__ */ new Set();
  for (let candidate of candidates) {
    if (!candidate || isUnsafeRemotePath(candidate)) continue;
    let unwrapped = unwrapFileUri(candidate).trim();
    if (!unwrapped || isUnsafeRemotePath(unwrapped)) continue;
    let normalized = (normalizeWorkspacePath ? normalizeWorkspacePath(unwrapped) : unwrapped).trim();
    !normalized || isUnsafeRemotePath(normalized) || seen.has(normalized) || (seen.add(normalized), out.push(normalized));
  }
  return out;
}
function parseWorkspaceUrisColumn(raw, normalizeWorkspacePath) {
  if (typeof raw != "string") return [];
  let trimmed = raw.trim();
  if (!trimmed) return [];
  let candidates = [];
  try {
    let parsed = JSON.parse(trimmed);
    Array.isArray(parsed) ? candidates = parsed.filter((v) => typeof v == "string") : typeof parsed == "string" && (candidates = [parsed]);
  } catch {
    candidates = [trimmed];
  }
  return normalizeWorkspaceUris(candidates, normalizeWorkspacePath);
}
function optionalTrimmedString(val) {
  return typeof val != "string" ? null : val.trim() || null;
}
var SUMMARY_COLUMNS = [
  "conversation_id",
  "title",
  "preview",
  "step_count",
  "last_modified_time",
  "workspace_uris",
  "project_id",
  "parent_conversation_id",
  "nesting_depth",
  "agent_name",
  "raw_summary",
  "status",
  "not_fully_idle",
  "killed"
], MAX_ANNOTATION_BYTES = 65536, ARCHIVED_PBTXT_RE = /\barchived\s*:\s*(true|false)\b/;
function readConversationAnnotations(antigravityRootDir) {
  let annotationsDir = path.join(antigravityRootDir, "annotations"), entries;
  try {
    entries = fs2.readdirSync(annotationsDir, { withFileTypes: !0 });
  } catch {
    return { archivedById: /* @__PURE__ */ new Map(), dirExists: !1 };
  }
  let archivedById = /* @__PURE__ */ new Map();
  for (let entry of entries) {
    if (entry.name.startsWith(".") || !entry.name.toLowerCase().endsWith(".pbtxt"))
      continue;
    let convId = entry.name.slice(0, -6).trim();
    if (!convId) continue;
    let fullPath = path.join(annotationsDir, entry.name);
    try {
      let stat = fs2.statSync(fullPath);
      if (!stat.isFile() || stat.size > MAX_ANNOTATION_BYTES) continue;
      let unquoted = fs2.readFileSync(fullPath, "utf8").replace(/"(?:\\.|[^"\\])*"/g, '""'), match = ARCHIVED_PBTXT_RE.exec(unquoted);
      match && archivedById.set(convId, match[1] === "true");
    } catch {
    }
  }
  return { archivedById, dirExists: !0 };
}
function readConversationSummariesWithStatus(antigravityRootDir, normalizeWorkspacePath) {
  let dbPath = path.join(antigravityRootDir, "conversation_summaries.db");
  if (!(!!dbPath && fs2.existsSync(dbPath)))
    return { summaries: /* @__PURE__ */ new Map(), dbExists: !1, dbReadable: !1 };
  let summaries = withReadOnlyDb(
    dbPath,
    null,
    (db) => {
      let existingCols = getTableColumns(db, "conversation_summaries");
      if (!existingCols.has("conversation_id"))
        return null;
      let selectCols = SUMMARY_COLUMNS.filter((col) => existingCols.has(col)), rows = db.prepare(`SELECT ${selectCols.join(", ")} FROM conversation_summaries`).all(), result = /* @__PURE__ */ new Map();
      for (let row of rows) {
        let conversationId = optionalTrimmedString(row.conversation_id);
        if (!conversationId) continue;
        let isKilled = Number(row.killed) === 1, isRunning = row.status === "CASCADE_RUN_STATUS_RUNNING" || Number(row.not_fully_idle) === 1, runStatus = isKilled ? "killed" : isRunning ? "running" : "idle", rawSummary = row.raw_summary instanceof Uint8Array ? row.raw_summary : null;
        result.set(conversationId, {
          conversationId,
          title: typeof row.title == "string" ? row.title : "",
          preview: typeof row.preview == "string" ? row.preview : "",
          stepCount: typeof row.step_count == "number" && Number.isFinite(row.step_count) ? row.step_count : 0,
          lastModifiedMs: parseTimestampMs2(row.last_modified_time),
          workspacePaths: parseWorkspaceUrisColumn(
            row.workspace_uris,
            normalizeWorkspacePath
          ),
          projectId: typeof row.project_id == "string" ? row.project_id : "",
          parentConversationId: optionalTrimmedString(row.parent_conversation_id),
          nestingDepth: typeof row.nesting_depth == "number" && Number.isFinite(row.nesting_depth) ? row.nesting_depth : 0,
          agentName: optionalTrimmedString(row.agent_name),
          subagentRole: extractSubagentRoleFromRawSummary(rawSummary),
          runStatus
        });
      }
      return result;
    }
  );
  return summaries === null ? { summaries: /* @__PURE__ */ new Map(), dbExists: !0, dbReadable: !1 } : { summaries, dbExists: !0, dbReadable: !0 };
}
function readConversationGenMetadata(dbPath) {
  return withReadOnlyDb(dbPath, [], (db) => {
    let cols = getTableColumns(db, "gen_metadata");
    if (!cols.has("idx") || !cols.has("data"))
      return [];
    let rows = db.prepare("SELECT idx, data FROM gen_metadata ORDER BY idx ASC").all(), steps = [];
    for (let row of rows) {
      let parsedIdx = Number(row.idx ?? 0), idx = Number.isFinite(parsedIdx) ? parsedIdx : 0, data = row.data instanceof Uint8Array ? row.data : null, root = data ? parseProto(data) : [], meta = findFirstMessage(root, 1) ?? root, modelSlug = findFirstString(meta, 19), modelLabel = findFirstString(meta, 21), resolvedModel = (modelLabel ? normalizeModelSelectionLabel(modelLabel) : null) ?? modelSlug, usage = findFirstMessage(meta, 4), nonCachedTokens = (usage ? findFirstVarintNumber(usage, 2) : null) ?? 0, cachedTokens = (usage ? findFirstVarintNumber(usage, 5) : null) ?? 0, outputTokens = (usage ? findFirstVarintNumber(usage, 3) : null) ?? 0, thinkingTokens = usage ? findFirstVarintNumber(usage, 9) : null, responseTokens = usage ? findFirstVarintNumber(usage, 10) : null, tag9 = findFirstMessage(meta, 9), ctxInfo = tag9 ? findFirstMessage(tag9, 10) : null, liveContextTokens = ctxInfo ? findFirstVarintNumber(ctxInfo, 1) : null, contextLimitTokens = ctxInfo ? findFirstVarintNumber(ctxInfo, 4) : null, durationMsg = findFirstMessage(meta, 12), durationSecs = (durationMsg ? findFirstVarintNumber(durationMsg, 1) : null) ?? 0, durationNanos = (durationMsg ? findFirstVarintNumber(durationMsg, 2) : null) ?? 0, modelDurationMs = Math.max(
        0,
        Math.round(durationSecs * 1e3 + durationNanos / 1e6)
      );
      steps.push({
        idx,
        modelSlug,
        modelLabel,
        resolvedModel,
        nonCachedTokens,
        cachedTokens,
        outputTokens,
        thinkingTokens,
        responseTokens,
        liveContextTokens,
        contextLimitTokens,
        modelDurationMs
      });
    }
    return steps;
  });
}
function readTrajectoryMetadataBlob(dbPath) {
  return withReadOnlyDb(dbPath, null, (db) => {
    if (!getTableColumns(db, "trajectory_metadata_blob").has("data"))
      return null;
    let row = db.prepare("SELECT data FROM trajectory_metadata_blob LIMIT 1").get();
    if (!row || !(row.data instanceof Uint8Array) || row.data.length === 0)
      return null;
    let root = parseProto(row.data), rawUris = [];
    for (let f1 of root)
      if (!(f1.tag !== 1 || f1.type !== "message" || !Array.isArray(f1.val)))
        for (let inner of f1.val)
          inner.tag === 1 && inner.type === "string" && typeof inner.val == "string" && rawUris.push(inner.val);
    if (rawUris.length === 0) {
      for (let f7 of root)
        if (f7.tag === 7) {
          if (f7.type === "string" && typeof f7.val == "string")
            rawUris.push(f7.val);
          else if (f7.type === "message" && Array.isArray(f7.val))
            for (let inner of f7.val)
              inner.type === "string" && typeof inner.val == "string" && rawUris.push(inner.val);
        }
    }
    let tag2 = findFirstMessage(root, 2), startedSecs = tag2 ? findFirstVarintNumber(tag2, 1) : null, startedAtMs = startedSecs !== null && startedSecs > 0 ? Math.round(startedSecs * 1e3) : null;
    return {
      workspacePaths: normalizeWorkspaceUris(rawUris),
      startedAtMs
    };
  });
}
function parseAutoCompactOverride(rawVal, modelWindowSize = DEFAULT_AUTO_COMPACT_WINDOW) {
  if (!rawVal) return null;
  let trimmed = rawVal.trim();
  if (!trimmed) return null;
  let pctMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*%$/);
  if (pctMatch) {
    let pct = Number(pctMatch[1]);
    if (!Number.isFinite(pct) || pct <= 0 || pct > 100) return null;
    let computed = Math.round(pct / 100 * modelWindowSize);
    return computed > 0 ? computed : null;
  }
  let unitMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*([kKmM])$/);
  if (unitMatch) {
    let num = Number(unitMatch[1]);
    if (!Number.isFinite(num) || num <= 0) return null;
    let mult = unitMatch[2].toLowerCase() === "k" ? 1e3 : 1e6, computed = Math.round(num * mult);
    return computed > 0 ? computed : null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    let num = Math.round(Number(trimmed));
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  return null;
}
function resolveStepContextLimit(model, dbLimit, surface, overrideEnv) {
  if (typeof dbLimit == "number" && Number.isFinite(dbLimit) && dbLimit > 0)
    return Math.round(dbLimit);
  if (surface === "cli") {
    let rawOverride = overrideEnv !== void 0 ? overrideEnv : process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE, parsedOverride = parseAutoCompactOverride(rawOverride);
    if (parsedOverride !== null && parsedOverride > 0)
      return parsedOverride;
  }
  return /gemini[- ]?4/i.test(model) ? 512e3 : 256e3;
}
function getCompanionDbSignature(dbPath) {
  let dbStat = null;
  try {
    dbStat = fs2.statSync(dbPath);
  } catch {
    return {
      dbPath,
      exists: !1,
      dbMtimeMs: 0,
      walSize: 0,
      walMtimeMs: 0
    };
  }
  let walSize = 0, walMtimeMs = 0;
  try {
    let walStat = fs2.statSync(`${dbPath}-wal`);
    walSize = walStat.size, walMtimeMs = walStat.mtimeMs;
  } catch {
  }
  return {
    dbPath,
    exists: !0,
    dbMtimeMs: dbStat.mtimeMs,
    walSize,
    walMtimeMs
  };
}

// src/server/skillEfficiency.ts
import fs3 from "node:fs";
import os from "node:os";
import path2 from "node:path";
var PLUGIN_REGISTRY_TTL_MS = 3e4, pluginRegistryCache = /* @__PURE__ */ new Map();
var GENERIC_CLI_NAMES = /* @__PURE__ */ new Set([
  "run",
  "test",
  "build",
  "start",
  "stop",
  "status",
  "check",
  "install",
  "bash",
  "sh",
  "zsh",
  "node",
  "python",
  "python3",
  "git",
  "ls",
  "cat",
  "env",
  "echo",
  "sed",
  "awk",
  "grep"
]);
function readTextSafe(filePath) {
  if (!filePath || isUnsafeRemotePath(filePath)) return null;
  try {
    return !fs3.existsSync(filePath) || !fs3.statSync(filePath).isFile() ? null : fs3.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}
function extractYamlSkillName(text) {
  let fmMatch = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!fmMatch) return null;
  let nameMatch = fmMatch[1].match(/(?:^|\n)\s*name:\s*["']?([a-zA-Z0-9_.-]+)["']?/);
  return nameMatch ? nameMatch[1].trim() : null;
}
function collectPluginCliBinaries(dirPath, idLower, entryLower, out) {
  try {
    if (!fs3.existsSync(dirPath)) return;
    let entries = fs3.readdirSync(dirPath, { withFileTypes: !0 });
    for (let ent of entries) {
      if (!ent.isFile() && !ent.isSymbolicLink()) continue;
      let stripped = ent.name.replace(/\.(?:exe|cmd|bat)$/i, "");
      if (stripped.includes(".")) continue;
      let lower = stripped.toLowerCase();
      GENERIC_CLI_NAMES.has(lower) || (lower === idLower || lower === entryLower || lower.startsWith(`${idLower}-`) || lower.startsWith(`${entryLower}-`)) && out.add(lower);
    }
  } catch {
  }
}
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function textMentionsAnyToken(body, tokens) {
  if (!body || tokens.length === 0) return !1;
  let cleanBody = body.replace(/https?:\/\/[^\s)>\]"']+/gi, " ");
  for (let tok of tokens) {
    if (!tok) continue;
    let pattern = tok.endsWith("_") ? `(?:^|[^a-zA-Z0-9_-])${escapeRegex(tok)}[a-zA-Z0-9_-]+` : `(?:^|[^a-zA-Z0-9_-])${escapeRegex(tok)}(?:$|[^a-zA-Z0-9_-])`;
    if (new RegExp(pattern, "i").test(cleanBody)) return !0;
  }
  return !1;
}
var DOT_CONFIG_DIRS = [
  ".gemini",
  ".agents",
  ".agent",
  "_agents",
  "_agent",
  ".claude",
  ".codex",
  ".cursor"
], WORKSPACE_CUSTOMIZATION_ROOTS = [".agents", ".agent", "_agents", "_agent"];
function normalizeSlashes(raw) {
  return unwrapFileUri(raw).trim().replace(/\\/g, "/");
}
function isWithinDirectory(candidateNorm, dirNorm, caseInsensitive) {
  let cleanDir = dirNorm.replace(/\/+$/, "");
  if (!cleanDir) return !1;
  if (caseInsensitive) {
    let lc = candidateNorm.toLowerCase(), ld = cleanDir.toLowerCase();
    return lc === ld || lc.startsWith(`${ld}/`);
  }
  return candidateNorm === cleanDir || candidateNorm.startsWith(`${cleanDir}/`);
}
function classifyCustomizationPath(rawPath, projectPath, homeDir = os.homedir()) {
  let norm = normalizeSlashes(rawPath);
  if (!norm) return null;
  if (/(?:^|\/)\.gemini\/antigravity\/builtin\/(?:plugins|skills)(?:\/|$)/i.test(norm) || /(?:^|\/)builtin\/(?:plugins|skills)(?:\/|$)/i.test(norm))
    return { origin: "builtin", scope: "builtin" };
  if (/(?:^|\/)\.gemini\/config\/(?:plugins|skills)(?:\/|$)/i.test(norm) || /(?:^|\/)\.gemini\/antigravity\/(?:plugins|skills)(?:\/|$)/i.test(norm) || /^~\/(?:\.gemini|\.agents|\.agent|_agents|_agent|\.claude|\.codex|\.cursor)\//i.test(norm) || /^(?:\/Users\/[^/]+|\/home\/[^/]+|[A-Za-z]:\/Users\/[^/]+)\/(?:\.gemini|\.agents|\.agent|_agents|_agent|\.claude|\.codex|\.cursor)\//i.test(
    norm
  ))
    return { origin: "external", scope: "global" };
  let homeNorm = normalizeSlashes(homeDir).replace(/\/+$/, "");
  if (homeNorm) {
    let winHome = isWindowsPath(homeDir) || isWindowsPath(rawPath);
    for (let dotDir of DOT_CONFIG_DIRS)
      if (isWithinDirectory(norm, `${homeNorm}/${dotDir}`, winHome))
        return { origin: "external", scope: "global" };
  }
  if (projectPath && !isVirtualProjectPath(projectPath)) {
    let projNorm = normalizeSlashes(projectPath).replace(/\/+$/, ""), winProj = isWindowsPath(projectPath) || isWindowsPath(rawPath);
    if (projNorm && isWithinDirectory(norm, projNorm, winProj))
      return { origin: "external", scope: "project" };
  }
  return /(?:^|\/)(?:\.agents|\.agent|_agents|_agent|\.gemini|\.claude|\.codex|\.cursor)\/(?:plugins|skills)(?:\/|$)/i.test(
    norm
  ) ? { origin: "external", scope: "project" } : null;
}
function collectStandaloneSkillNames(dirPath, target) {
  try {
    if (!fs3.existsSync(dirPath)) return;
    for (let ent of fs3.readdirSync(dirPath, { withFileTypes: !0 })) {
      if (!ent.isDirectory() && !ent.isSymbolicLink()) continue;
      let skillDir = path2.join(dirPath, ent.name);
      target.add(ent.name);
      let skillMd = readTextSafe(path2.join(skillDir, "SKILL.md")), yamlName = skillMd ? extractYamlSkillName(skillMd) : null;
      yamlName && target.add(yamlName);
    }
  } catch {
  }
}
function discoverInstalledPlugins(pluginsDirs, options) {
  let hasExplicitDirs = Array.isArray(pluginsDirs) || typeof pluginsDirs == "string", dirs;
  if (Array.isArray(pluginsDirs))
    dirs = pluginsDirs;
  else if (typeof pluginsDirs == "string")
    dirs = [pluginsDirs];
  else {
    dirs = [];
    let proj = options?.projectPath;
    if (proj && !options?.isRemote && !isVirtualProjectPath(proj) && !isUnsafeRemotePath(proj))
      for (let rootName of WORKSPACE_CUSTOMIZATION_ROOTS) {
        let candidate = path2.join(proj, rootName, "plugins");
        try {
          fs3.existsSync(candidate) && dirs.push(candidate);
        } catch {
        }
      }
    dirs.push(
      path2.join(os.homedir(), ".gemini", "config", "plugins"),
      path2.join(os.homedir(), ".gemini", "antigravity", "builtin", "plugins")
    );
  }
  let cacheKey = `${dirs.join(path2.delimiter)}|proj=${options?.isRemote ? "" : options?.projectPath ?? ""}|remote=${options?.isRemote ? 1 : 0}|explicit=${hasExplicitDirs ? 1 : 0}`, now = Date.now(), cached = pluginRegistryCache.get(cacheKey);
  if (cached && cached.expiresAt > now)
    return cached.registry;
  let byId = /* @__PURE__ */ new Map(), cliToPlugin = /* @__PURE__ */ new Map(), mcpToPlugin = /* @__PURE__ */ new Map(), builtinSkillNames = /* @__PURE__ */ new Set(), globalSkillNames = /* @__PURE__ */ new Set();
  if (!hasExplicitDirs) {
    collectStandaloneSkillNames(
      path2.join(os.homedir(), ".gemini", "antigravity", "builtin", "skills"),
      builtinSkillNames
    );
    for (let globalDir of [
      path2.join(os.homedir(), ".agents", "skills"),
      path2.join(os.homedir(), ".gemini", "config", "skills"),
      path2.join(os.homedir(), ".gemini", "antigravity", "skills"),
      path2.join(os.homedir(), ".claude", "skills")
    ])
      collectStandaloneSkillNames(globalDir, globalSkillNames);
  }
  for (let pluginsDir of dirs)
    if (!(!pluginsDir || isUnsafeRemotePath(pluginsDir)))
      try {
        if (fs3.existsSync(pluginsDir)) {
          let entries = fs3.readdirSync(pluginsDir, { withFileTypes: !0 });
          for (let entry of entries) {
            if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
            let pluginPath = path2.join(pluginsDir, entry.name), stat = null;
            try {
              stat = fs3.statSync(pluginPath);
            } catch {
              stat = null;
            }
            if (!stat || !stat.isDirectory()) continue;
            let id = entry.name, displayName = entry.name, manifestText = readTextSafe(path2.join(pluginPath, "plugin.json"));
            if (manifestText)
              try {
                let parsed = JSON.parse(manifestText);
                typeof parsed.name == "string" && parsed.name.trim() && (id = parsed.name.trim()), typeof parsed.displayName == "string" && parsed.displayName.trim() ? displayName = parsed.displayName.trim() : displayName = id;
              } catch {
              }
            if (byId.has(id)) continue;
            let mcpSet = /* @__PURE__ */ new Set(), mcpText = readTextSafe(path2.join(pluginPath, "mcp_config.json"));
            if (mcpText)
              try {
                let parsedMcp = JSON.parse(mcpText);
                if (parsedMcp?.mcpServers && typeof parsedMcp.mcpServers == "object")
                  for (let serverKey of Object.keys(parsedMcp.mcpServers)) {
                    let clean = serverKey.trim();
                    clean && mcpSet.add(clean);
                  }
              } catch {
              }
            let cliSet = /* @__PURE__ */ new Set(), idLower = id.toLowerCase(), entryLower = entry.name.toLowerCase();
            collectPluginCliBinaries(path2.join(pluginPath, "bin"), idLower, entryLower, cliSet);
            let skillsDir = path2.join(pluginPath, "skills"), rawSkills = [];
            try {
              if (fs3.existsSync(skillsDir))
                for (let skillEnt of fs3.readdirSync(skillsDir, { withFileTypes: !0 })) {
                  if (!skillEnt.isDirectory() && !skillEnt.isSymbolicLink()) continue;
                  let skillFolder = path2.join(skillsDir, skillEnt.name);
                  collectPluginCliBinaries(
                    path2.join(skillFolder, "scripts"),
                    idLower,
                    entryLower,
                    cliSet
                  );
                  let skillMd = readTextSafe(path2.join(skillFolder, "SKILL.md")) ?? "", yamlName = skillMd ? extractYamlSkillName(skillMd) : null;
                  rawSkills.push({
                    dirName: skillEnt.name,
                    name: yamlName || skillEnt.name,
                    body: skillMd
                  });
                }
            } catch {
            }
            let cliNames = Array.from(cliSet).sort(), mcpServerNames = Array.from(mcpSet).sort(), mentionTokens = [
              ...cliNames,
              ...mcpServerNames.map((s) => `${id}_${s}`),
              ...mcpServerNames.map((s) => `${entry.name}_${s}`),
              ...mcpServerNames.length > 0 ? [
                `mcp_${id}_`,
                `mcp_${entry.name}_`,
                ...mcpServerNames.map((s) => `mcp_${s}_`),
                "call_mcp_tool"
              ] : []
            ], skills = /* @__PURE__ */ new Map();
            for (let sk of rawSkills) {
              let mentions = textMentionsAnyToken(sk.body, mentionTokens), meta = {
                name: sk.name,
                dirName: sk.dirName,
                mentionsMcpOrCli: mentions
              };
              skills.set(sk.name, meta), skills.set(sk.dirName, meta);
            }
            let classification = classifyCustomizationPath(
              pluginPath,
              options?.projectPath
            ) ?? { origin: "external", scope: "global" }, info = {
              id,
              dirName: entry.name,
              displayName,
              installPath: pluginPath,
              origin: classification.origin,
              scope: classification.scope,
              cliNames,
              mcpServerNames,
              skills,
              hasExecutableSurface: cliNames.length > 0 || mcpServerNames.length > 0
            };
            byId.set(entry.name, info), byId.set(id, info);
            for (let cli of cliNames)
              cliToPlugin.set(cli, id);
            for (let srv of mcpServerNames)
              mcpToPlugin.has(srv) || mcpToPlugin.set(srv, id), mcpToPlugin.has(`${id}_${srv}`) || mcpToPlugin.set(`${id}_${srv}`, id), mcpToPlugin.has(`${entry.name}_${srv}`) || mcpToPlugin.set(`${entry.name}_${srv}`, id);
          }
        }
      } catch {
      }
  let registry = {
    byId,
    cliToPlugin,
    mcpToPlugin,
    ...builtinSkillNames.size > 0 ? { builtinSkillNames } : {},
    ...globalSkillNames.size > 0 ? { globalSkillNames } : {}
  };
  return pluginRegistryCache.set(cacheKey, {
    registry,
    expiresAt: now + PLUGIN_REGISTRY_TTL_MS
  }), registry;
}
function isSkillRequiresExecution(plugin, skillName) {
  if (!plugin || !plugin.hasExecutableSurface) return !1;
  let distinctSkillNames = /* @__PURE__ */ new Set();
  for (let meta of plugin.skills.values())
    distinctSkillNames.add(meta.name);
  let singleSkill = distinctSkillNames.size <= 1, mentions = !!(skillName ? plugin.skills.get(skillName) : void 0)?.mentionsMcpOrCli;
  return !!(plugin.cliNames.length > 0 && (singleSkill || mentions) || plugin.mcpServerNames.length > 0 && (singleSkill || mentions));
}
function resolveMergedOriginScope(origins, scopes) {
  let hasBuiltinOrigin = !1, hasExternalOrigin = !1;
  for (let o of origins)
    o === "external" ? hasExternalOrigin = !0 : o === "builtin" && (hasBuiltinOrigin = !0);
  let hasBuiltinScope = !1, hasGlobalScope = !1, hasProjectScope = !1, hasMixedScope = !1;
  for (let s of scopes)
    s === "mixed" ? hasMixedScope = !0 : s === "project" ? hasProjectScope = !0 : s === "global" ? hasGlobalScope = !0 : s === "builtin" && (hasBuiltinScope = !0);
  let origin = hasExternalOrigin ? "external" : hasBuiltinOrigin ? "builtin" : void 0, scope;
  return hasMixedScope || hasProjectScope && hasGlobalScope ? scope = "mixed" : hasProjectScope ? scope = "project" : hasGlobalScope ? scope = "global" : hasBuiltinScope && (scope = "builtin"), {
    ...origin ? { origin } : {},
    ...scope ? { scope } : {}
  };
}
function resolveToolPluginAndChild(tc, registry, projectPath) {
  let makePluginHit = (rawPluginId, childKind, childName, footprint, skillNameForExecCheck, pathOverride) => {
    let info = registry.byId.get(rawPluginId), resolvedId = info?.id ?? rawPluginId, candidatePath = pathOverride ?? tc.targetPath, pathClass = candidatePath ? classifyCustomizationPath(candidatePath, projectPath) : null, origin = pathClass?.origin ?? info?.origin, scope = pathClass?.scope ?? info?.scope;
    return {
      parentId: `plugin:${resolvedId}`,
      parentName: info?.displayName ?? rawPluginId,
      parentKind: "Plugin",
      ...origin ? { origin } : {},
      ...scope ? { scope } : {},
      childKey: `${childKind}:${childName}`,
      childName,
      childKind,
      footprint,
      requiresExecution: footprint === "instruction" ? isSkillRequiresExecution(info, skillNameForExecCheck) : !1,
      targetPath: tc.targetPath
    };
  };
  if (tc.category === "skill") {
    if (tc.skillPlugin && tc.skillPlugin !== "builtin") {
      let childLabel = tc.skillName || (tc.targetPath ? pathBaseName(pathDirName(tc.targetPath)) : "skill");
      return makePluginHit(
        tc.skillPlugin,
        "SubSkill",
        childLabel,
        "instruction",
        tc.skillName
      );
    }
    if (tc.skillName) {
      if (registry.byId.has(tc.skillName))
        return makePluginHit(
          tc.skillName,
          "SubSkill",
          tc.skillName,
          "instruction",
          tc.skillName
        );
      let refName = tc.targetPath ? pathBaseName(tc.targetPath) : "SKILL.md", pathClass = tc.targetPath ? classifyCustomizationPath(tc.targetPath, projectPath) : null, origin = pathClass?.origin, scope = pathClass?.scope;
      return origin || (tc.skillPlugin === "builtin" || registry.builtinSkillNames?.has(tc.skillName) ? (origin = "builtin", scope = "builtin") : registry.globalSkillNames?.has(tc.skillName) && (origin = "external", scope = "global")), {
        parentId: `skill:${tc.skillName}`,
        parentName: tc.skillName,
        parentKind: "Skill",
        ...origin ? { origin } : {},
        ...scope ? { scope } : {},
        childKey: `Reference:${refName}`,
        childName: refName,
        childKind: "Reference",
        footprint: "instruction",
        requiresExecution: !1,
        targetPath: tc.targetPath
      };
    }
    return null;
  }
  if (tc.category === "mcp") {
    let rawServer = (tc.mcpServer || "").trim();
    if (!rawServer) return null;
    let childLabel = tc.toolName;
    if (tc.toolName === "call_mcp_tool" && tc.argsPreview.includes("/")) {
      let slashIdx = tc.argsPreview.indexOf("/"), extracted = tc.argsPreview.slice(slashIdx + 1).trim();
      extracted && (childLabel = extracted);
    } else tc.toolName.startsWith(`mcp_${rawServer}_`) ? childLabel = tc.toolName.slice(`mcp_${rawServer}_`.length) || tc.toolName : childLabel = tc.toolName.replace(/^mcp_[^_]+_/, "");
    let mappedPlugin = registry.mcpToPlugin.get(rawServer);
    if (mappedPlugin)
      return makePluginHit(mappedPlugin, "MCP", childLabel, "execution", null);
    if (registry.byId.has(rawServer))
      return makePluginHit(rawServer, "MCP", childLabel, "execution", null);
    let longestMatch = "";
    for (let knownId of registry.byId.keys())
      rawServer.startsWith(`${knownId}_`) && knownId.length > longestMatch.length && (longestMatch = knownId);
    return longestMatch ? makePluginHit(longestMatch, "MCP", childLabel, "execution", null) : {
      parentId: `plugin:${rawServer}`,
      parentName: rawServer,
      parentKind: "Plugin",
      childKey: `MCP:${childLabel}`,
      childName: childLabel,
      childKind: "MCP",
      footprint: "execution",
      requiresExecution: !1,
      targetPath: tc.targetPath
    };
  }
  if (tc.category === "command") {
    let segments = (tc.argsPreview || "").split(/&&|\|\||;|\r?\n/);
    for (let rawSeg of segments) {
      let seg = rawSeg.trim();
      if (!seg) continue;
      for (; /^[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+/.test(seg); )
        seg = seg.replace(/^[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|\S+)\s+/, "").trim();
      if (!seg) continue;
      let scriptMatch = seg.replace(/\\/g, "/").match(
        /^(?:(?:bash|sh|zsh|python3?|py|node|cmd(?:\.exe)?\s+\/c)\s+)?["']?([^\s"']*(?:\.gemini\/(?:config|antigravity\/builtin)|(?:\.agents|\.agent|_agents|_agent))\/plugins\/([^/\s"']+)\/(?:skills|scripts|bin)\/([^\s"']+))/i
      );
      if (scriptMatch && scriptMatch[2]) {
        let scriptBase = pathBaseName(scriptMatch[3] || scriptMatch[2]);
        return makePluginHit(
          scriptMatch[2],
          "CLI",
          scriptBase,
          "execution",
          null,
          scriptMatch[1]
        );
      }
      let firstTokMatch = seg.match(/^(?:"([^"]+)"|'([^']+)'|(\S+))/);
      if (firstTokMatch) {
        let rawTok = firstTokMatch[1] ?? firstTokMatch[2] ?? firstTokMatch[3] ?? "", baseTok = pathBaseName(rawTok).replace(/\.(?:exe|cmd|bat)$/i, "").toLowerCase(), pluginId = registry.cliToPlugin.get(baseTok);
        if (pluginId)
          return makePluginHit(pluginId, "CLI", baseTok, "execution", null);
      }
    }
    return null;
  }
  return null;
}
function resolveToolPluginOrSkill(tc, registry) {
  let hit = resolveToolPluginAndChild(tc, registry);
  return hit ? {
    id: hit.parentId,
    name: hit.parentName,
    kind: hit.parentKind
  } : null;
}
function formatErrorSampleTarget(tc) {
  if (tc.targetPath)
    return pathTailSegments(tc.targetPath, 2) || pathBaseName(tc.targetPath);
  let preview = (tc.argsPreview || "").trim().replace(/\s+/g, " ");
  return preview ? preview.slice(0, 90) : null;
}
function normalizeErrorSampleMessage(raw) {
  return (raw || "").trim().replace(/\s+/g, " ").slice(0, 500) || "Tool reported an execution error.";
}
function addErrorSample(map, sample, includeChildInKey = !0) {
  let key = includeChildInKey ? `${sample.childName ?? ""}|${sample.toolName}|${sample.message.toLowerCase()}` : `${sample.toolName}|${sample.message.toLowerCase()}`, existing = map.get(key);
  existing ? existing.count += sample.count : map.set(key, { ...sample });
}
function finalizeErrorSamples(map, max) {
  return map.size === 0 ? [] : Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, max);
}
function mergeIntervalsMs(intervals) {
  if (intervals.length === 0) return 0;
  let sorted = intervals.filter((iv) => iv.end >= iv.start && iv.start > 0).sort((a, b) => a.start - b.start);
  if (sorted.length === 0) return 0;
  let total = 0, curStart = sorted[0].start, curEnd = sorted[0].end;
  for (let i = 1; i < sorted.length; i++) {
    let iv = sorted[i];
    iv.start <= curEnd ? iv.end > curEnd && (curEnd = iv.end) : (total += curEnd - curStart, curStart = iv.start, curEnd = iv.end);
  }
  return total += curEnd - curStart, total;
}
function fmtShortTok(n) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(Math.round(n));
}
function fmtCeilingTok(n) {
  return n >= 1e6 && n % 1e6 === 0 ? `${n / 1e6}M` : n >= 1e3 ? n % 1e3 === 0 ? `${n / 1e3}k` : `${(n / 1e3).toFixed(1)}k` : String(Math.round(n));
}
function fmtShortDur(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "0s";
  if (ms < 1e3) return `${Math.round(ms)}ms`;
  let totalSec = Math.round(ms / 1e3);
  if (totalSec < 60) return `${(ms / 1e3).toFixed(1)}s`;
  let min = Math.floor(totalSec / 60), remSec = totalSec % 60;
  if (min < 60) return `${min}m ${remSec}s`;
  let hr = Math.floor(min / 60), remMin = min % 60;
  return `${hr}h ${remMin}m`;
}
function sortConversationsParentsFirst(conversations) {
  let byId = /* @__PURE__ */ new Map();
  for (let c of conversations)
    byId.set(c.conversationId, c);
  let depthCache = /* @__PURE__ */ new Map(), computeDepth = (id, visited) => {
    if (depthCache.has(id)) return depthCache.get(id);
    if (visited.has(id) || visited.size >= 16) return 0;
    let conv = byId.get(id);
    if (!conv || !conv.parentConversationId || !byId.has(conv.parentConversationId))
      return depthCache.set(id, 0), 0;
    visited.add(id);
    let d = 1 + computeDepth(conv.parentConversationId, visited);
    return depthCache.set(id, d), d;
  };
  return [...conversations].sort((a, b) => {
    let da = computeDepth(a.conversationId, /* @__PURE__ */ new Set()), db = computeDepth(b.conversationId, /* @__PURE__ */ new Set());
    return da - db;
  });
}
function collectDescendantIds(rootId, childrenMap) {
  let out = /* @__PURE__ */ new Set([rootId]), queue = [rootId];
  for (; queue.length > 0 && out.size < 256; ) {
    let cur = queue.shift();
    for (let childId of childrenMap.get(cur) ?? [])
      out.has(childId) || (out.add(childId), queue.push(childId));
  }
  return out;
}
function buildPrescription(name, _kind, instructionTokens, totalTokens, unusedChildren, dupChildren) {
  let parts = [];
  if (unusedChildren.length > 0 && parts.push(
    `Loaded ${unusedChildren.join(", ")} without invoking its CLI/MCP tools \u2014 disable this plugin in Plugins Manager when you do not need it on this project.`
  ), dupChildren.length > 0) {
    let dupDesc = dupChildren.map((d) => `${d.name} (+${d.dup}\xD7 extra)`).join(", ");
    parts.push(
      `Re-loaded the same instructions multiple times in one chat (${dupDesc}) \u2014 starting a fresh chat avoids carrying them again.`
    );
  }
  let instrShare = totalTokens > 0 ? instructionTokens / totalTokens : 0;
  return instructionTokens >= 25e3 && instrShare >= 0.75 && parts.push(
    `${Math.round(instrShare * 100)}% (+${fmtShortTok(instructionTokens)} tok) of ${name}'s context footprint came from static instructions carried across steps \u2014 disable it when unused or keep chats shorter.`
  ), parts.length > 0 ? parts.join(" ") : null;
}
function comparePluginSkillMetricsByImpact(a, b) {
  let aCost = a.drivenCostUsd ?? -1, bCost = b.drivenCostUsd ?? -1;
  return aCost !== bCost && (aCost >= 0 || bCost >= 0) ? bCost - aCost : b.drivenActiveMs - a.drivenActiveMs || b.totalTokens - a.totalTokens || b.calls - a.calls || a.name.localeCompare(b.name);
}
function computeScopeSkillEfficiency(conversations, pricingRules, options = {}) {
  let registry = options.registry ?? discoverInstalledPlugins(
    void 0,
    options.projectPath !== void 0 || options.isRemote !== void 0 ? { projectPath: options.projectPath, isRemote: options.isRemote } : void 0
  ), fallbackChatCount = options.fallbackChatCount ?? 1, orderedConvs = sortConversationsParentsFirst(conversations), scopeConvIds = new Set(orderedConvs.map((c) => c.conversationId)), childrenMap = /* @__PURE__ */ new Map(), parentById = /* @__PURE__ */ new Map();
  for (let c of orderedConvs)
    if (c.parentConversationId && scopeConvIds.has(c.parentConversationId)) {
      let list = childrenMap.get(c.parentConversationId) ?? [];
      list.push(c.conversationId), childrenMap.set(c.parentConversationId, list), parentById.set(c.conversationId, c.parentConversationId);
    }
  let rootConvById = /* @__PURE__ */ new Map();
  for (let c of orderedConvs) {
    let cur = c.conversationId, visited = /* @__PURE__ */ new Set([cur]);
    for (; parentById.has(cur) && visited.size < 16; ) {
      let next = parentById.get(cur);
      if (visited.has(next)) break;
      visited.add(next), cur = next;
    }
    rootConvById.set(c.conversationId, cur);
  }
  let toolHitByConv = /* @__PURE__ */ new Map(), execParentsByConv = /* @__PURE__ */ new Map();
  for (let c of orderedConvs) {
    let hitMap = /* @__PURE__ */ new Map(), execSet = /* @__PURE__ */ new Set();
    for (let tc of c.toolCalls) {
      let hit = resolveToolPluginAndChild(tc, registry, options.projectPath);
      hit && (hitMap.set(tc, hit), hit.footprint === "execution" && execSet.add(hit.parentId));
    }
    toolHitByConv.set(c.conversationId, hitMap), execParentsByConv.set(c.conversationId, execSet);
  }
  let unusedToolsByConv = /* @__PURE__ */ new Map();
  for (let c of orderedConvs) {
    let familyIds = collectDescendantIds(c.conversationId, childrenMap), familyExecParents = /* @__PURE__ */ new Set();
    for (let fid of familyIds)
      for (let pid of execParentsByConv.get(fid) ?? [])
        familyExecParents.add(pid);
    let unusedSet = /* @__PURE__ */ new Set(), hitMap = toolHitByConv.get(c.conversationId);
    for (let [tc, hit] of hitMap.entries())
      hit.footprint === "instruction" && hit.requiresExecution && (familyExecParents.has(hit.parentId) || unusedSet.add(tc));
    unusedToolsByConv.set(c.conversationId, unusedSet);
  }
  let parentsMap = /* @__PURE__ */ new Map(), getOrCreateParent = (hit) => {
    let p = parentsMap.get(hit.parentId);
    return p || (p = {
      id: hit.parentId,
      name: hit.parentName,
      kind: hit.parentKind,
      origins: /* @__PURE__ */ new Set(),
      scopes: /* @__PURE__ */ new Set(),
      calls: 0,
      errors: 0,
      errorSamples: /* @__PURE__ */ new Map(),
      toolIntervals: [],
      unplacedToolMs: 0,
      drivenIntervals: [],
      unplacedDrivenMs: 0,
      drivenCostKnown: !1,
      drivenCostAcc: 0,
      contextCostKnown: !1,
      contextCostAcc: 0,
      instructionTokens: 0,
      executionTokens: 0,
      directTokens: 0,
      compoundedCacheTokens: 0,
      warnings: /* @__PURE__ */ new Set(),
      targetPaths: /* @__PURE__ */ new Set(),
      children: /* @__PURE__ */ new Map(),
      chatIds: /* @__PURE__ */ new Set()
    }, parentsMap.set(hit.parentId, p)), p;
  }, getOrCreateChild = (p, hit) => {
    let ch = p.children.get(hit.childKey);
    return ch || (ch = {
      key: hit.childKey,
      name: hit.childName,
      kind: hit.childKind,
      calls: 0,
      errors: 0,
      errorSamples: /* @__PURE__ */ new Map(),
      intervals: [],
      unplacedDrivenMs: 0,
      drivenCostKnown: !1,
      drivenCostAcc: 0,
      instructionTokens: 0,
      executionTokens: 0,
      duplicateReads: 0,
      isUnusedLoad: !1,
      targetPaths: /* @__PURE__ */ new Set()
    }, p.children.set(hit.childKey, ch)), ch;
  }, spawnInheritedGuide = /* @__PURE__ */ new Map(), topPluginsByConv = /* @__PURE__ */ new Map(), diagnosticsByConv = /* @__PURE__ */ new Map(), allScopeIntervals = [], unplacedScopeActiveMs = 0, scopeCostKnown = !1, scopeCostSum = 0, sumStepsContextTokens = 0, sumAllToolsContextTokens = 0;
  for (let c of orderedConvs) {
    let hitMap = toolHitByConv.get(c.conversationId), unusedSet = unusedToolsByConv.get(c.conversationId), convParentImpact = /* @__PURE__ */ new Map(), stepModelMap = /* @__PURE__ */ new Map();
    for (let ps of c.plannerSteps)
      stepModelMap.set(ps.stepIndex, ps.model), c.hasTokenTelemetry && (sumStepsContextTokens += ps.inputTokens + ps.cacheReadTokens);
    let toolsByStep = /* @__PURE__ */ new Map(), skillReadCounts = /* @__PURE__ */ new Map();
    for (let tc of c.toolCalls) {
      let list = toolsByStep.get(tc.plannerStepIndex) ?? [];
      list.push(tc), toolsByStep.set(tc.plannerStepIndex, list), c.hasTokenTelemetry && (sumAllToolsContextTokens += tc.attributedInputTokens + tc.compoundedCacheTokens);
      let hit = hitMap.get(tc);
      if (!hit) continue;
      let p = getOrCreateParent(hit), ch = getOrCreateChild(p, hit);
      if (hit.origin && p.origins.add(hit.origin), hit.scope && p.scopes.add(hit.scope), p.calls += 1, ch.calls += 1, p.chatIds.add(rootConvById.get(c.conversationId) ?? c.conversationId), tc.isError) {
        p.errors += 1, ch.errors += 1;
        let sample = {
          message: normalizeErrorSampleMessage(tc.errorPreview),
          toolName: tc.toolName,
          target: formatErrorSampleTarget(tc),
          count: 1,
          ...tc.errorTriage?.headline ? { headline: tc.errorTriage.headline } : {},
          ...tc.errorTriage?.searchQuery ? { searchQuery: tc.errorTriage.searchQuery } : {},
          ...c.conversationId ? { conversationId: c.conversationId } : {},
          ...c.title ? { conversationTitle: c.title } : {},
          stepIndex: tc.stepIndex,
          childName: hit.childName,
          childKind: hit.childKind
        };
        addErrorSample(ch.errorSamples, sample), addErrorSample(p.errorSamples, sample);
      }
      tc.targetPath && (p.targetPaths.add(tc.targetPath), ch.targetPaths.add(tc.targetPath)), tc.startedAtMs !== null && tc.startedAtMs > 0 ? p.toolIntervals.push({
        start: tc.startedAtMs,
        end: Math.max(tc.startedAtMs, tc.completedAtMs ?? tc.startedAtMs + tc.durationMs)
      }) : p.unplacedToolMs += tc.durationMs;
      let callTok = tc.attributedInputTokens + tc.compoundedCacheTokens;
      if (p.directTokens += tc.attributedInputTokens, p.compoundedCacheTokens += tc.compoundedCacheTokens, hit.footprint === "instruction" ? (p.instructionTokens += callTok, ch.instructionTokens += callTok) : (p.executionTokens += callTok, ch.executionTokens += callTok), unusedSet.has(tc) && (ch.isUnusedLoad = !0, p.warnings.add("Unused load")), tc.category === "skill" && (!tc.targetPath || /[\\/]SKILL\.md$/i.test(tc.targetPath))) {
        let readKey = tc.targetPath ? isWindowsPath(tc.targetPath) ? tc.targetPath.replace(/\\/g, "/").toLowerCase() : tc.targetPath : `${hit.parentId}:${hit.childKey}`, prev = skillReadCounts.get(readKey);
        prev ? (prev.count += 1, prev.wastedTok += callTok, ch.duplicateReads += 1, p.warnings.add("Duplicate read")) : skillReadCounts.set(readKey, {
          count: 1,
          hit,
          firstStep: tc.stepIndex,
          firstTurn: tc.turnIndex,
          wastedTok: 0
        });
      }
      let model = stepModelMap.get(tc.plannerStepIndex) ?? "", ctxEst = estimateStepCost(
        {
          inputTokens: tc.attributedInputTokens,
          cacheReadTokens: tc.compoundedCacheTokens,
          outputTokens: 0
        },
        model,
        pricingRules
      );
      !ctxEst.unpriced && ctxEst.totalUsd !== null && (p.contextCostKnown = !0, p.contextCostAcc += ctxEst.totalUsd);
      let prevConvImpact = convParentImpact.get(p.id) ?? { name: p.name, ms: 0, tok: 0 };
      prevConvImpact.tok += callTok, convParentImpact.set(p.id, prevConvImpact);
    }
    let guidingHit = (c.parentConversationId ? spawnInheritedGuide.get(c.conversationId) : null) ?? null, convHadPlacedIntervals = !1;
    for (let i = 0; i < c.plannerSteps.length; i++) {
      let step = c.plannerSteps[i], prevStep = i > 0 ? c.plannerSteps[i - 1] : null;
      step.isCompaction === !0 && (guidingHit = null);
      let stepTools = toolsByStep.get(step.stepIndex) ?? [], prevTools = prevStep ? toolsByStep.get(prevStep.stepIndex) ?? [] : [], stepIntervals = [], stepUnplacedMs = 0;
      if (step.createdAtMs > 0 && step.modelDurationMs > 0) {
        let mEnd = step.completedAtMs && step.completedAtMs >= step.createdAtMs ? step.completedAtMs : step.createdAtMs + step.modelDurationMs;
        stepIntervals.push({ start: step.createdAtMs, end: mEnd });
      } else step.modelDurationMs > 0 && (stepUnplacedMs += step.modelDurationMs);
      for (let tc of stepTools) {
        if (isIdleWaitTool(tc.toolName)) continue;
        let childIds = tc.childConversationIds && tc.childConversationIds.length > 0 ? tc.childConversationIds : tc.childConversationId ? [tc.childConversationId] : [];
        tc.category === "subagent" && childIds.length > 0 && childIds.some((cid) => scopeConvIds.has(cid)) || (tc.startedAtMs !== null && tc.startedAtMs > 0 ? stepIntervals.push({
          start: tc.startedAtMs,
          end: Math.max(tc.startedAtMs, tc.completedAtMs ?? tc.startedAtMs + tc.durationMs)
        }) : stepUnplacedMs += tc.durationMs);
      }
      stepIntervals.length > 0 ? (convHadPlacedIntervals = !0, allScopeIntervals.push(...stepIntervals)) : unplacedScopeActiveMs += stepUnplacedMs;
      let stepEst = step.inputTokens + step.cacheReadTokens + step.outputTokens > 0 ? estimateStepCost(step, step.model, pricingRules) : { unpriced: !0, totalUsd: null };
      !stepEst.unpriced && stepEst.totalUsd !== null && (scopeCostKnown = !0, scopeCostSum += stepEst.totalUsd);
      let ownHits = [];
      for (let tc of stepTools) {
        let h = hitMap.get(tc);
        h && (ownHits.push(h), tc.category === "skill" && !unusedSet.has(tc) && (guidingHit = h));
      }
      let activeStepHits = ownHits;
      if (activeStepHits.length === 0 && prevTools.length > 0) {
        let prevHits = [];
        for (let ptc of prevTools) {
          let ph = hitMap.get(ptc);
          ph && prevHits.push(ph);
        }
        prevHits.length > 0 && (activeStepHits = prevHits);
      }
      activeStepHits.length === 0 && guidingHit && (activeStepHits = [guidingHit]);
      let guideAtSpawn = guidingHit ?? (activeStepHits.length > 0 ? activeStepHits[0] : null);
      if (guideAtSpawn)
        for (let tc of stepTools) {
          let childIds = tc.childConversationIds && tc.childConversationIds.length > 0 ? tc.childConversationIds : tc.childConversationId ? [tc.childConversationId] : [];
          for (let cid of childIds)
            spawnInheritedGuide.has(cid) || spawnInheritedGuide.set(cid, guideAtSpawn);
        }
      if (activeStepHits.length > 0) {
        let uniqueParents = /* @__PURE__ */ new Map(), uniqueChildren = /* @__PURE__ */ new Map();
        for (let h of activeStepHits) {
          uniqueParents.has(h.parentId) || uniqueParents.set(h.parentId, h);
          let ck = `${h.parentId}#${h.childKey}`;
          uniqueChildren.has(ck) || uniqueChildren.set(ck, h);
        }
        let pCount = uniqueParents.size, stepMergedMs = mergeIntervalsMs(stepIntervals) + stepUnplacedMs;
        for (let ph of uniqueParents.values()) {
          let p = getOrCreateParent(ph);
          p.chatIds.add(rootConvById.get(c.conversationId) ?? c.conversationId), pCount === 1 && stepIntervals.length > 0 ? p.drivenIntervals.push(...stepIntervals) : stepMergedMs > 0 && (p.unplacedDrivenMs += stepMergedMs / pCount), !stepEst.unpriced && stepEst.totalUsd !== null && (p.drivenCostKnown = !0, p.drivenCostAcc += stepEst.totalUsd / pCount);
          let imp = convParentImpact.get(p.id) ?? { name: p.name, ms: 0, tok: 0 };
          imp.ms += stepMergedMs / pCount, convParentImpact.set(p.id, imp);
        }
        let cCount = uniqueChildren.size;
        for (let chHit of uniqueChildren.values()) {
          let p = getOrCreateParent(chHit), ch = getOrCreateChild(p, chHit);
          cCount === 1 && stepIntervals.length > 0 ? ch.intervals.push(...stepIntervals) : stepMergedMs > 0 && (ch.unplacedDrivenMs += stepMergedMs / cCount), !stepEst.unpriced && stepEst.totalUsd !== null && (ch.drivenCostKnown = !0, ch.drivenCostAcc += stepEst.totalUsd / cCount);
        }
      }
    }
    if (!convHadPlacedIntervals && c.plannerSteps.length === 0 && c.activeMs > 0)
      unplacedScopeActiveMs += c.activeMs;
    else if (!convHadPlacedIntervals && c.plannerSteps.length > 0) {
      let fallbackToolIvs = [];
      for (let tc of c.toolCalls)
        tc.startedAtMs !== null && tc.startedAtMs > 0 && fallbackToolIvs.push({
          start: tc.startedAtMs,
          end: Math.max(tc.startedAtMs, tc.completedAtMs ?? tc.startedAtMs + tc.durationMs)
        });
      fallbackToolIvs.length > 0 ? allScopeIntervals.push(...fallbackToolIvs) : c.activeMs > 0 && unplacedScopeActiveMs === 0 && (unplacedScopeActiveMs += c.activeMs);
    }
    let sortedConvParents = Array.from(convParentImpact.values()).sort((a, b) => b.ms - a.ms || b.tok - a.tok || a.name.localeCompare(b.name)).map((x) => x.name);
    topPluginsByConv.set(c.conversationId, sortedConvParents.slice(0, 6));
    let convDiags = buildConversationLiveDiagnostics(
      c,
      hitMap,
      unusedSet,
      skillReadCounts
    );
    diagnosticsByConv.set(c.conversationId, convDiags);
  }
  let computedScopeActiveMs = mergeIntervalsMs(allScopeIntervals) + unplacedScopeActiveMs, scopeActiveMs = options.scopeActiveMsOverride !== void 0 && options.scopeActiveMsOverride > 0 ? options.scopeActiveMsOverride : computedScopeActiveMs, scopeCostUsd = scopeCostKnown ? scopeCostSum : null, scopeContextTokens = sumStepsContextTokens > 0 ? sumStepsContextTokens : sumAllToolsContextTokens, rawParents = Array.from(parentsMap.values()).map((p) => {
    let rawToolMs = mergeIntervalsMs(p.toolIntervals) + p.unplacedToolMs, rawDrivenMs = mergeIntervalsMs(p.drivenIntervals) + p.unplacedDrivenMs || rawToolMs;
    return { p, rawToolMs, rawDrivenMs };
  }), sumDrivenMs = rawParents.reduce((s, r) => s + r.rawDrivenMs, 0), timeScale = scopeActiveMs > 0 && sumDrivenMs > scopeActiveMs ? scopeActiveMs / sumDrivenMs : 1, effectiveScopeActiveMs = scopeActiveMs > 0 ? scopeActiveMs : sumDrivenMs;
  return {
    pluginSkillMetrics: rawParents.map(({ p, rawToolMs, rawDrivenMs }) => {
      let drivenActiveMs = Math.round(rawDrivenMs * timeScale), totalTokens = p.directTokens + p.compoundedCacheTokens;
      p.instructionTokens >= 25e3 && totalTokens > 0 && p.instructionTokens / totalTokens >= 0.75 && p.warnings.add("High markdown carry");
      let drivenCostUsd = p.drivenCostKnown ? p.drivenCostAcc : p.contextCostKnown ? p.contextCostAcc : null, estimatedCostUsd = p.contextCostKnown ? p.contextCostAcc : drivenCostUsd, children = Array.from(p.children.values()).map((ch) => {
        let chDrivenMs = Math.round(
          (mergeIntervalsMs(ch.intervals) + ch.unplacedDrivenMs) * timeScale
        ), chTotalTok = ch.instructionTokens + ch.executionTokens, childSamples = finalizeErrorSamples(ch.errorSamples, 3);
        return {
          key: ch.key,
          name: ch.name,
          kind: ch.kind,
          calls: ch.calls,
          errors: ch.errors,
          ...childSamples.length > 0 ? { errorSamples: childSamples } : {},
          drivenActiveMs: chDrivenMs,
          drivenCostUsd: ch.drivenCostKnown ? ch.drivenCostAcc : null,
          instructionTokens: ch.instructionTokens,
          executionTokens: ch.executionTokens,
          totalTokens: chTotalTok,
          duplicateReads: ch.duplicateReads,
          isUnusedLoad: ch.isUnusedLoad,
          targetPaths: Array.from(ch.targetPaths).slice(0, 8)
        };
      }).sort(
        (a, b) => (b.drivenCostUsd ?? -1) - (a.drivenCostUsd ?? -1) || b.drivenActiveMs - a.drivenActiveMs || b.totalTokens - a.totalTokens || a.name.localeCompare(b.name)
      ), unusedChildren = children.filter((c) => c.isUnusedLoad).map((c) => c.name), dupChildren = children.filter((c) => c.duplicateReads > 0).map((c) => ({ name: c.name, dup: c.duplicateReads })), prescription = buildPrescription(
        p.name,
        p.kind,
        p.instructionTokens,
        totalTokens,
        unusedChildren,
        dupChildren
      ), warnings = Array.from(p.warnings), parentSamples = finalizeErrorSamples(p.errorSamples, 5), timeShare = effectiveScopeActiveMs > 0 ? Math.min(1, drivenActiveMs / effectiveScopeActiveMs) : 0, costShare = scopeCostUsd !== null && scopeCostUsd > 0 && drivenCostUsd !== null ? Math.min(1, drivenCostUsd / scopeCostUsd) : null, tokenShare = scopeContextTokens > 0 ? Math.min(1, totalTokens / scopeContextTokens) : 0, originScope = resolveMergedOriginScope(p.origins, p.scopes);
      return {
        id: p.id,
        name: p.name,
        kind: p.kind,
        ...originScope,
        calls: p.calls,
        errors: p.errors,
        ...parentSamples.length > 0 ? { errorSamples: parentSamples } : {},
        totalDurationMs: rawToolMs,
        drivenActiveMs,
        timeShare,
        drivenCostUsd,
        costShare,
        instructionTokens: p.instructionTokens,
        executionTokens: p.executionTokens,
        directTokens: p.directTokens,
        compoundedCacheTokens: p.compoundedCacheTokens,
        totalTokens,
        tokenShare,
        estimatedCostUsd,
        warningCount: warnings.length,
        warnings,
        prescription,
        targetPaths: Array.from(p.targetPaths).slice(0, 10),
        children,
        chatCount: p.chatIds.size > 0 ? p.chatIds.size : fallbackChatCount
      };
    }).sort(comparePluginSkillMetricsByImpact),
    diagnosticsByConv,
    topPluginsByConv,
    scopeActiveMs: effectiveScopeActiveMs,
    scopeCostUsd,
    scopeContextTokens
  };
}
function buildConversationLiveDiagnostics(c, hitMap, unusedSet, skillReadCounts) {
  let findings = [], plannerSteps = c.plannerSteps, toolCalls = c.toolCalls, filesTouched = c.filesTouched, topTokenTools = [...toolCalls].filter((tc) => tc.attributedInputTokens > 0 || tc.compoundedCacheTokens > 0).sort(
    (a, b) => b.attributedInputTokens + b.compoundedCacheTokens - (a.attributedInputTokens + a.compoundedCacheTokens)
  ).slice(0, 5);
  for (let tc of topTokenTools) {
    let hit = hitMap.get(tc), label;
    hit ? hit.parentKind === "Plugin" ? label = hit.childName && hit.childName.toLowerCase() !== hit.parentName.toLowerCase() ? `Plugin ${hit.parentName} \u203A ${hit.childName}` : `Plugin ${hit.parentName}` : label = `Skill: ${hit.parentName}` : tc.skillName ? label = `Skill: ${tc.skillName}` : tc.mcpServer ? label = `MCP ${tc.mcpServer}: ${tc.toolName}` : label = `${tc.toolName}${tc.targetPath ? ` (${pathBaseName(tc.targetPath)})` : ""}`, findings.push({
      id: `tok-${tc.stepIndex}-${tc.toolName}`,
      severity: tc.compoundedCacheTokens > 25e3 ? "warning" : "info",
      category: "token_driver",
      title: `Token driver: ${label}`,
      detail: `${(tc.resultBytes / 1024).toFixed(1)} KB output added ~${fmtShortTok(tc.attributedInputTokens)} direct input tokens and ~${fmtShortTok(tc.compoundedCacheTokens)} compounded cache reads.`,
      stepIndex: tc.stepIndex,
      turnIndex: tc.turnIndex,
      impactTokens: tc.attributedInputTokens + tc.compoundedCacheTokens,
      impactMs: tc.durationMs,
      citation: `Step ${tc.stepIndex} (Turn ${tc.turnIndex + 1})`
    });
  }
  let reportedUnusedKeys = /* @__PURE__ */ new Set();
  for (let tc of unusedSet) {
    let hit = hitMap.get(tc);
    if (!hit) continue;
    let uk = `${hit.parentId}:${hit.childKey}`;
    if (reportedUnusedKeys.has(uk)) continue;
    reportedUnusedKeys.add(uk);
    let wasted = tc.attributedInputTokens + tc.compoundedCacheTokens, subLabel = hit.childName.toLowerCase() !== hit.parentName.toLowerCase() ? ` \u203A ${hit.childName}` : "";
    findings.push({
      id: `unused-${tc.stepIndex}-${hit.parentId}`,
      severity: "warning",
      category: "unused_skill",
      title: `Unused skill load: ${hit.parentName}${subLabel}`,
      detail: `SKILL.md was loaded (+${fmtShortTok(wasted)} direct + cache carry) without any ${hit.parentName} CLI or MCP tool calls in this chat. Tighten its description trigger so it only activates when needed.`,
      stepIndex: tc.stepIndex,
      turnIndex: tc.turnIndex,
      impactTokens: wasted,
      impactMs: tc.durationMs,
      citation: `Step ${tc.stepIndex} (Turn ${tc.turnIndex + 1})`
    });
  }
  for (let [readKey, info] of skillReadCounts.entries()) {
    if (info.count < 2) continue;
    let subLabel = info.hit.childName && info.hit.childName !== "SKILL.md" && info.hit.childName.toLowerCase() !== info.hit.parentName.toLowerCase() ? ` \u203A ${info.hit.childName}` : "";
    findings.push({
      id: `dupskill-${info.firstStep}-${info.hit.childKey}`,
      severity: "warning",
      category: "unused_skill",
      title: `Duplicate skill read: ${info.hit.parentName}${subLabel} (${info.count}\xD7)`,
      detail: `The same SKILL.md was read ${info.count} times in one conversation, adding ~${fmtShortTok(info.wastedTok)} redundant tokens.`,
      stepIndex: info.firstStep,
      turnIndex: info.firstTurn,
      impactTokens: info.wastedTok,
      impactMs: null,
      citation: `Step ${info.firstStep}`
    });
  }
  let convParentTokens = /* @__PURE__ */ new Map();
  for (let tc of toolCalls) {
    let hit = hitMap.get(tc);
    if (!hit) continue;
    let tok = tc.attributedInputTokens + tc.compoundedCacheTokens, cur = convParentTokens.get(hit.parentId) ?? {
      name: hit.parentName,
      instr: 0,
      total: 0,
      firstStep: tc.stepIndex,
      firstTurn: tc.turnIndex
    };
    cur.total += tok, hit.footprint === "instruction" && (cur.instr += tok), convParentTokens.set(hit.parentId, cur);
  }
  for (let [pid, stat] of convParentTokens.entries())
    stat.instr >= 25e3 && stat.total > 0 && stat.instr / stat.total >= 0.75 && findings.push({
      id: `overhead-${pid}`,
      severity: "warning",
      category: "high_skill_overhead",
      title: `High instruction carry: ${stat.name}`,
      detail: `${Math.round(stat.instr / stat.total * 100)}% (+${fmtShortTok(stat.instr)} tok) of ${stat.name}'s context footprint came from SKILL.md / reference markdown carried in prompt cache. Split bulky reference material into on-demand files.`,
      stepIndex: stat.firstStep,
      turnIndex: stat.firstTurn,
      impactTokens: stat.instr,
      impactMs: null,
      citation: `Step ${stat.firstStep}`
    });
  if (c.hasTokenTelemetry) {
    let getEffectiveCtx = (s) => s.liveContextTokens !== null && s.liveContextTokens !== void 0 && s.liveContextTokens > 0 ? s.liveContextTokens : s.totalContextTokens, getCeiling = (s) => s.contextLimitTokens && s.contextLimitTokens > 0 ? s.contextLimitTokens : resolveStepContextLimit(s.model, null, "antigravity"), criticalCompaction = plannerSteps.find((s) => s.isCompaction === !0), criticalZone = plannerSteps.find((s) => {
      let limit = getCeiling(s);
      return limit > 0 && getEffectiveCtx(s) / limit >= 0.95;
    }), warningZone = plannerSteps.find((s) => {
      let limit = getCeiling(s), ratio = limit > 0 ? getEffectiveCtx(s) / limit : 0;
      return ratio >= 0.8 && ratio < 0.95;
    });
    if (criticalCompaction) {
      let limit = getCeiling(criticalCompaction), reclaimed = criticalCompaction.compactedTokens ?? 0, peakNote = criticalZone ? ` (context peaked at ${fmtShortTok(getEffectiveCtx(criticalZone))} / ${Math.round(
        getEffectiveCtx(criticalZone) / getCeiling(criticalZone) * 100
      )}%)` : "";
      findings.push({
        id: `cliff-compact-${criticalCompaction.stepIndex}`,
        severity: "critical",
        category: "compaction_cliff",
        title: `Context compacted (-${fmtShortTok(reclaimed)}) against ${fmtCeilingTok(limit)} ceiling at Step ${criticalCompaction.stepIndex}`,
        detail: `Compaction reclaimed -${fmtShortTok(reclaimed)} tokens on ${fmtCeilingTok(limit)} ceiling${peakNote} \u2014 risking cache resets and lost detail.`,
        stepIndex: criticalCompaction.stepIndex,
        turnIndex: criticalCompaction.turnIndex,
        impactTokens: reclaimed > 0 ? reclaimed : getEffectiveCtx(criticalCompaction),
        impactMs: criticalCompaction.modelDurationMs,
        citation: `Planner Step ${criticalCompaction.stepIndex}`
      });
    } else if (criticalZone) {
      let eff = getEffectiveCtx(criticalZone), limit = getCeiling(criticalZone), pct = Math.round(eff / limit * 100);
      findings.push({
        id: `cliff-95-${criticalZone.stepIndex}`,
        severity: "critical",
        category: "compaction_cliff",
        title: `Reached ${pct}% of ${fmtCeilingTok(limit)} context ceiling at Step ${criticalZone.stepIndex}`,
        detail: `Context reached ${fmtShortTok(eff)} / ${fmtCeilingTok(limit)} tokens (${pct}% \u2014 ${criticalZone.attributedSummary || "context growth"}), risking forced compaction and cache resets.`,
        stepIndex: criticalZone.stepIndex,
        turnIndex: criticalZone.turnIndex,
        impactTokens: eff,
        impactMs: criticalZone.modelDurationMs,
        citation: `Planner Step ${criticalZone.stepIndex}`
      });
    }
    let criticalStepIdx = (criticalCompaction ?? criticalZone)?.stepIndex;
    if (warningZone && warningZone.stepIndex !== criticalStepIdx) {
      let eff = getEffectiveCtx(warningZone), limit = getCeiling(warningZone), pct = Math.round(eff / limit * 100);
      findings.push({
        id: `cliff-80-${warningZone.stepIndex}`,
        severity: "warning",
        category: "compaction_cliff",
        title: `Crossed 80% context warning (${pct}% of ${fmtCeilingTok(limit)}) at Step ${warningZone.stepIndex}`,
        detail: `Context reached ${fmtShortTok(eff)} / ${fmtCeilingTok(limit)} tokens (${pct}% \u2014 ${warningZone.attributedSummary || "context growth"}). Pipe noisy outputs or delegate broad reads to subagents.`,
        stepIndex: warningZone.stepIndex,
        turnIndex: warningZone.turnIndex,
        impactTokens: eff,
        impactMs: warningZone.modelDurationMs,
        citation: `Planner Step ${warningZone.stepIndex}`
      });
    }
  }
  let coveredThrashCalls = /* @__PURE__ */ new Set(), runStart = 0;
  for (; runStart < toolCalls.length; ) {
    let tc = toolCalls[runStart];
    if (!tc.isError) {
      runStart += 1;
      continue;
    }
    let runEnd = runStart + 1;
    for (; runEnd < toolCalls.length && toolCalls[runEnd].isError && toolCalls[runEnd].toolName === tc.toolName; )
      runEnd += 1;
    let streak = toolCalls.slice(runStart, runEnd);
    if (streak.length >= 2) {
      for (let s of streak) coveredThrashCalls.add(s);
      let wastedTok = streak.reduce(
        (s, x) => s + x.attributedInputTokens + x.compoundedCacheTokens,
        0
      ), wastedMs = streak.reduce((s, x) => s + x.durationMs, 0), targetHint = tc.targetPath ? ` (${pathBaseName(tc.targetPath)})` : "";
      findings.push({
        id: `thrash-${tc.stepIndex}-${tc.toolName}`,
        severity: "warning",
        category: "tool_thrash",
        title: `Tool retry thrash: ${tc.toolName}${targetHint} (${streak.length} consecutive errors)`,
        detail: `${streak.length} consecutive failed ${tc.toolName} calls wasted ${fmtShortDur(wastedMs)} and ~${fmtShortTok(wastedTok)} tokens${tc.errorPreview ? `: ${tc.errorPreview.slice(0, 100)}` : ""}.`,
        stepIndex: tc.stepIndex,
        turnIndex: tc.turnIndex,
        impactTokens: wastedTok,
        impactMs: wastedMs,
        citation: `Step ${tc.stepIndex} (Turn ${tc.turnIndex + 1})`
      });
    }
    runStart = runEnd;
  }
  let turnTargetGroups = /* @__PURE__ */ new Map();
  for (let tc of toolCalls) {
    let targetKey = null;
    if (tc.toolName === "edit_file" || tc.toolName === "replace_file_content" || tc.toolName === "multi_replace_file_content") {
      let tgt = (tc.targetPath || tc.argsPreview || "").trim();
      tgt && (targetKey = `${tc.turnIndex}|edit|${tgt}`);
    } else if (tc.toolName === "run_command") {
      let cmd = (tc.argsPreview || "").trim().slice(0, 80);
      cmd && (targetKey = `${tc.turnIndex}|cmd|${cmd}`);
    }
    if (targetKey) {
      let list = turnTargetGroups.get(targetKey) ?? [];
      list.push(tc), turnTargetGroups.set(targetKey, list);
    }
  }
  for (let group of turnTargetGroups.values()) {
    if (group.length < 3) continue;
    let errCalls = group.filter((x) => x.isError);
    if (errCalls.length < 2 || errCalls.every((x) => coveredThrashCalls.has(x))) continue;
    let first = errCalls[0], wastedTok = errCalls.reduce(
      (s, x) => s + x.attributedInputTokens + x.compoundedCacheTokens,
      0
    ), wastedMs = errCalls.reduce((s, x) => s + x.durationMs, 0), targetHint = first.targetPath ? ` (${pathBaseName(first.targetPath)})` : first.argsPreview ? ` (${first.argsPreview.slice(0, 32)})` : "";
    findings.push({
      id: `thrash-turn-${first.turnIndex}-${first.stepIndex}-${first.toolName}`,
      severity: "warning",
      category: "tool_thrash",
      title: `Tool retry thrash: ${first.toolName}${targetHint} (${errCalls.length} errors in ${group.length} attempts)`,
      detail: `${group.length} ${first.toolName} attempts in Turn ${first.turnIndex + 1} hit ${errCalls.length} errors, wasting ${fmtShortDur(wastedMs)} and ~${fmtShortTok(wastedTok)} tokens${first.errorPreview ? `: ${first.errorPreview.slice(0, 100)}` : ""}.`,
      stepIndex: first.stepIndex,
      turnIndex: first.turnIndex,
      impactTokens: wastedTok,
      impactMs: wastedMs,
      citation: `Step ${first.stepIndex} (Turn ${first.turnIndex + 1})`
    });
  }
  if (c.parentConversationId === null) {
    let toolsByTurn = /* @__PURE__ */ new Map();
    for (let tc of toolCalls) {
      let arr = toolsByTurn.get(tc.turnIndex) ?? [];
      arr.push(tc), toolsByTurn.set(tc.turnIndex, arr);
    }
    for (let [turnIdx, tTools] of toolsByTurn.entries()) {
      let explore = tTools.filter(
        (t) => t.category === "file_read" || t.category === "search" || t.category === "command"
      ), writes = tTools.filter((t) => t.category === "file_write"), subs = tTools.filter((t) => t.category === "subagent"), carryTok = explore.reduce((s, t) => s + t.compoundedCacheTokens, 0);
      if (explore.length >= 6 && writes.length === 0 && subs.length === 0 && carryTok >= 25e3) {
        let firstStep = explore[0].stepIndex, durMs = explore.reduce((s, t) => s + t.durationMs, 0);
        findings.push({
          id: `subcand-turn-${turnIdx}`,
          severity: carryTok >= 5e4 ? "warning" : "info",
          category: "subagent_candidate",
          title: `Subagent candidate: ${explore.length} lookups in Turn ${turnIdx + 1}`,
          detail: `${explore.length} read/search/command calls stayed in the parent prompt cache (+${fmtShortTok(carryTok)} carry tokens). Delegate broad codebase exploration to a research subagent.`,
          stepIndex: firstStep,
          turnIndex: turnIdx,
          impactTokens: carryTok,
          impactMs: durMs,
          citation: `Turn ${turnIdx + 1} (Step ${firstStep})`
        });
      }
    }
  }
  for (let step of plannerSteps)
    step.isCacheMiss && findings.push({
      id: `miss-${step.stepIndex}`,
      severity: "warning",
      category: "cache_miss",
      title: `Cache miss at Step ${step.stepIndex}`,
      detail: `${step.cacheMissCause ?? "Prompt cache reset"} \u2014 ${fmtShortTok(step.inputTokens)} uncached input tokens (${Math.round(step.cacheHitRatio * 100)}% cache hit).`,
      stepIndex: step.stepIndex,
      turnIndex: step.turnIndex,
      impactTokens: step.inputTokens,
      impactMs: step.modelDurationMs,
      citation: `Planner Step ${step.stepIndex}`
    });
  let slowestCandidates = [];
  for (let tc of toolCalls)
    tc.durationMs >= 1500 && slowestCandidates.push({
      id: `slow-tc-${tc.stepIndex}-${tc.toolName}`,
      title: `Slow tool: ${tc.toolName}${tc.argsPreview ? ` (${tc.argsPreview.slice(0, 48)})` : ""}`,
      detail: `Took ${fmtShortDur(tc.durationMs)}${tc.isError ? " and exited with an error" : ""}.`,
      stepIndex: tc.stepIndex,
      turnIndex: tc.turnIndex,
      ms: tc.durationMs
    });
  for (let ps of plannerSteps)
    if (ps.modelDurationMs >= 3e3) {
      let outputNote = ps.thinkingTokens !== null && ps.thinkingTokens !== void 0 ? `(${fmtShortTok(ps.thinkingTokens)} thinking \xB7 ${fmtShortTok(
        ps.responseTokens ?? Math.max(0, ps.outputTokens - ps.thinkingTokens)
      )} reply)` : `(${fmtShortTok(ps.outputTokens)} output tokens)`;
      slowestCandidates.push({
        id: `slow-ps-${ps.stepIndex}`,
        title: `Long model step: ${ps.model} (Step ${ps.stepIndex})`,
        detail: `Model thinking/generation took ${fmtShortDur(ps.modelDurationMs)} ${outputNote}.`,
        stepIndex: ps.stepIndex,
        turnIndex: ps.turnIndex,
        ms: ps.modelDurationMs
      });
    }
  slowestCandidates.sort((a, b) => b.ms - a.ms).slice(0, 5).forEach((item) => {
    findings.push({
      id: item.id,
      severity: item.ms >= 1e4 ? "warning" : "info",
      category: "slow_step",
      title: item.title,
      detail: item.detail,
      stepIndex: item.stepIndex,
      turnIndex: item.turnIndex,
      impactTokens: null,
      impactMs: item.ms,
      citation: `Step ${item.stepIndex}`
    });
  });
  for (let f of filesTouched)
    f.reads >= 3 && findings.push({
      id: `reread-${f.path}`,
      severity: "info",
      category: "repeated_read",
      title: `Repeated reads: ${pathBaseName(f.path)} (${f.reads}\xD7)`,
      detail: `${f.path} was read ${f.reads} times (${(f.totalBytesRead / 1024).toFixed(1)} KB total), contributing ~${fmtShortTok(f.directTokens)} direct tokens.`,
      stepIndex: null,
      turnIndex: null,
      impactTokens: f.directTokens,
      impactMs: null,
      citation: f.path
    });
  for (let tc of toolCalls)
    tc.isError && findings.push({
      id: `err-${tc.stepIndex}-${tc.toolName}`,
      severity: "critical",
      category: "error_retry",
      title: `Tool error: ${tc.toolName} at Step ${tc.stepIndex}`,
      detail: tc.errorPreview ?? "Tool reported an execution error.",
      stepIndex: tc.stepIndex,
      turnIndex: tc.turnIndex,
      impactTokens: tc.attributedInputTokens,
      impactMs: tc.durationMs,
      citation: `Step ${tc.stepIndex}`
    });
  if (plannerSteps.length > 0) {
    let switchCount = 0, missCount = 0, missUncachedTokens = 0, firstSwitch = null, modelTotals = /* @__PURE__ */ new Map();
    for (let i = 0; i < plannerSteps.length; i++) {
      let ps = plannerSteps[i], normModel = (ps.model || "").trim() || "unknown", curTotals = modelTotals.get(normModel) ?? { tokens: 0, steps: 0 };
      curTotals.tokens += ps.inputTokens + ps.cacheReadTokens + ps.outputTokens, curTotals.steps += 1, modelTotals.set(normModel, curTotals), i > 0 && ((plannerSteps[i - 1].model || "").trim() || "unknown") !== normModel && (switchCount += 1, firstSwitch || (firstSwitch = { stepIndex: ps.stepIndex, turnIndex: ps.turnIndex }), ps.isCacheMiss && (missCount += 1, missUncachedTokens += ps.inputTokens));
    }
    if (switchCount > 0 && firstSwitch) {
      let grandTokens = Array.from(modelTotals.values()).reduce(
        (sum, v) => sum + v.tokens,
        0
      ), grandSteps = plannerSteps.length, mixParts = Array.from(modelTotals.entries()).sort((a, b) => b[1].tokens - a[1].tokens || b[1].steps - a[1].steps).slice(0, 4).map(([model, v]) => `${grandTokens > 0 ? Math.round(v.tokens / grandTokens * 100) : Math.round(v.steps / grandSteps * 100)}% ${model}`), missNote = missCount > 0 ? `${missCount} switch(es) triggered a prompt cache miss (+${fmtShortTok(missUncachedTokens)} uncached input).` : "All switches preserved prompt cache.";
      findings.push({
        id: "model-split-summary",
        severity: missCount > 0 ? "warning" : "info",
        category: "model_split",
        title: `Orchestrator switched models ${switchCount}\xD7 across ${modelTotals.size} models`,
        detail: `Model mix${grandTokens > 0 ? "" : " (by steps)"}: ${mixParts.join(", ")} \xB7 ${missNote}`,
        stepIndex: firstSwitch.stepIndex,
        turnIndex: firstSwitch.turnIndex,
        impactTokens: missUncachedTokens > 0 ? missUncachedTokens : null,
        impactMs: null,
        citation: `Step ${firstSwitch.stepIndex}`
      });
    }
  }
  return findings;
}
function mergePluginSkillMetrics(projectLists, globalTotals) {
  let map = /* @__PURE__ */ new Map(), sumMergedTokens = 0, sumMergedDrivenMs = 0;
  for (let { projectPath, metrics } of projectLists)
    for (let m of metrics) {
      let cur = map.get(m.id) ?? {
        id: m.id,
        name: m.name,
        kind: m.kind,
        origins: /* @__PURE__ */ new Set(),
        scopes: /* @__PURE__ */ new Set(),
        calls: 0,
        errors: 0,
        errorSamplesMap: /* @__PURE__ */ new Map(),
        totalDurationMs: 0,
        drivenActiveMs: 0,
        anyDrivenCost: !1,
        drivenCostSum: 0,
        anyEstCost: !1,
        estCostSum: 0,
        instructionTokens: 0,
        executionTokens: 0,
        directTokens: 0,
        compoundedCacheTokens: 0,
        totalTokens: 0,
        warnings: /* @__PURE__ */ new Set(),
        targetPaths: /* @__PURE__ */ new Set(),
        childrenMap: /* @__PURE__ */ new Map(),
        chatCount: 0,
        projects: /* @__PURE__ */ new Set()
      };
      m.origin && cur.origins.add(m.origin), m.scope && cur.scopes.add(m.scope), cur.calls += m.calls, cur.errors += m.errors;
      for (let s of m.errorSamples ?? [])
        addErrorSample(cur.errorSamplesMap, s);
      cur.totalDurationMs += m.totalDurationMs, cur.drivenActiveMs += m.drivenActiveMs, m.drivenCostUsd !== null && (cur.anyDrivenCost = !0, cur.drivenCostSum += m.drivenCostUsd), m.estimatedCostUsd !== null && (cur.anyEstCost = !0, cur.estCostSum += m.estimatedCostUsd), cur.instructionTokens += m.instructionTokens, cur.executionTokens += m.executionTokens, cur.directTokens += m.directTokens, cur.compoundedCacheTokens += m.compoundedCacheTokens, cur.totalTokens += m.totalTokens, cur.chatCount += m.chatCount, cur.projects.add(projectPath);
      for (let w of m.warnings) cur.warnings.add(w);
      for (let tp of m.targetPaths) cur.targetPaths.add(tp);
      for (let ch of m.children) {
        let existingCh = cur.childrenMap.get(ch.key) ?? {
          key: ch.key,
          name: ch.name,
          kind: ch.kind,
          calls: 0,
          errors: 0,
          drivenActiveMs: 0,
          drivenCostUsd: null,
          instructionTokens: 0,
          executionTokens: 0,
          totalTokens: 0,
          duplicateReads: 0,
          isUnusedLoad: !1,
          targetPaths: [],
          anyCost: !1,
          costSum: 0,
          errorSamplesMap: /* @__PURE__ */ new Map()
        };
        existingCh.calls += ch.calls, existingCh.errors += ch.errors;
        for (let s of ch.errorSamples ?? [])
          addErrorSample(existingCh.errorSamplesMap, s);
        existingCh.drivenActiveMs += ch.drivenActiveMs, existingCh.instructionTokens += ch.instructionTokens, existingCh.executionTokens += ch.executionTokens, existingCh.totalTokens += ch.totalTokens, existingCh.duplicateReads += ch.duplicateReads, existingCh.isUnusedLoad = existingCh.isUnusedLoad || ch.isUnusedLoad, existingCh.targetPaths = Array.from(
          /* @__PURE__ */ new Set([...existingCh.targetPaths, ...ch.targetPaths])
        ).slice(0, 8), ch.drivenCostUsd !== null && (existingCh.anyCost = !0, existingCh.costSum += ch.drivenCostUsd), cur.childrenMap.set(ch.key, existingCh);
      }
      map.set(m.id, cur), sumMergedTokens += m.totalTokens, sumMergedDrivenMs += m.drivenActiveMs;
    }
  let denomActiveMs = globalTotals && globalTotals.activeMs > 0 ? globalTotals.activeMs : sumMergedDrivenMs, denomCostUsd = globalTotals?.estimatedCostUsd ?? null, denomContextTok = globalTotals && globalTotals.contextTokens > 0 ? globalTotals.contextTokens : sumMergedTokens, timeScale = denomActiveMs > 0 && sumMergedDrivenMs > denomActiveMs ? denomActiveMs / sumMergedDrivenMs : 1;
  return Array.from(map.values()).map((e) => {
    let drivenActiveMs = Math.round(e.drivenActiveMs * timeScale), drivenCostUsd = e.anyDrivenCost ? e.drivenCostSum : null, estimatedCostUsd = e.anyEstCost ? e.estCostSum : drivenCostUsd, children = Array.from(e.childrenMap.values()).map(({ anyCost, costSum, errorSamplesMap, ...rest }) => {
      let chSamples = finalizeErrorSamples(errorSamplesMap, 3);
      return {
        ...rest,
        drivenActiveMs: Math.round(rest.drivenActiveMs * timeScale),
        drivenCostUsd: anyCost ? costSum : null,
        ...chSamples.length > 0 ? { errorSamples: chSamples } : {}
      };
    }).sort(
      (a, b) => (b.drivenCostUsd ?? -1) - (a.drivenCostUsd ?? -1) || b.drivenActiveMs - a.drivenActiveMs || b.totalTokens - a.totalTokens || a.name.localeCompare(b.name)
    ), unusedChildren = children.filter((c) => c.isUnusedLoad).map((c) => c.name), dupChildren = children.filter((c) => c.duplicateReads > 0).map((c) => ({ name: c.name, dup: c.duplicateReads })), prescription = buildPrescription(
      e.name,
      e.kind,
      e.instructionTokens,
      e.totalTokens,
      unusedChildren,
      dupChildren
    ), warnings = Array.from(e.warnings), mergedSamples = finalizeErrorSamples(e.errorSamplesMap, 5), originScope = resolveMergedOriginScope(e.origins, e.scopes);
    return {
      id: e.id,
      name: e.name,
      kind: e.kind,
      ...originScope,
      calls: e.calls,
      errors: e.errors,
      ...mergedSamples.length > 0 ? { errorSamples: mergedSamples } : {},
      totalDurationMs: e.totalDurationMs,
      drivenActiveMs,
      timeShare: denomActiveMs > 0 ? Math.min(1, drivenActiveMs / denomActiveMs) : 0,
      drivenCostUsd,
      costShare: denomCostUsd !== null && denomCostUsd > 0 && drivenCostUsd !== null ? Math.min(1, drivenCostUsd / denomCostUsd) : null,
      instructionTokens: e.instructionTokens,
      executionTokens: e.executionTokens,
      directTokens: e.directTokens,
      compoundedCacheTokens: e.compoundedCacheTokens,
      totalTokens: e.totalTokens,
      tokenShare: denomContextTok > 0 ? Math.min(1, e.totalTokens / denomContextTok) : 0,
      estimatedCostUsd,
      warningCount: warnings.length,
      warnings,
      prescription,
      targetPaths: Array.from(e.targetPaths).slice(0, 10),
      children,
      chatCount: e.chatCount,
      projectCount: e.projects.size
    };
  }).sort(comparePluginSkillMetricsByImpact);
}

// src/server/analytics.ts
function mergeIntervalsWallMs(intervals) {
  if (intervals.length === 0) return 0;
  let sorted = intervals.filter((iv) => iv.end >= iv.start && iv.start > 0).sort((a, b) => a.start - b.start);
  if (sorted.length === 0) return 0;
  let total = 0, curStart = sorted[0].start, curEnd = sorted[0].end;
  for (let i = 1; i < sorted.length; i++) {
    let iv = sorted[i];
    iv.start <= curEnd ? iv.end > curEnd && (curEnd = iv.end) : (total += curEnd - curStart, curStart = iv.start, curEnd = iv.end);
  }
  return total += curEnd - curStart, total;
}
function formatShortTokens(n) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(Math.round(n));
}
function tokensWithinTolerance(a, b) {
  if (a === b) return !0;
  let diff = Math.abs(a - b);
  if (diff <= 64) return !0;
  let denom = Math.max(a, b);
  return denom > 0 && diff / denom <= 0.05;
}
function alignGenMetadataToSteps(steps, genMetadata) {
  let aligned = /* @__PURE__ */ new Map();
  if (steps.length === 0 || genMetadata.length === 0) return aligned;
  let sortedGen = [...genMetadata].sort((a, b) => a.idx - b.idx), nextUnmatched = 0, drift = 0;
  for (let i = 0; i < steps.length; i++) {
    let step = steps[i], stepContext = step.inputTokens + step.cacheReadTokens, expectedJ = i + drift, candidateIndices = [], seen = /* @__PURE__ */ new Set(), addCandidate = (j) => {
      j >= nextUnmatched && j < sortedGen.length && Math.abs(j - expectedJ) <= 2 && !seen.has(j) && (seen.add(j), candidateIndices.push(j));
    };
    addCandidate(expectedJ);
    for (let offset = 0; offset <= 2; offset++)
      addCandidate(nextUnmatched + offset);
    for (let offset of [-1, 1, -2, 2])
      addCandidate(expectedJ + offset);
    for (let j of candidateIndices) {
      let g = sortedGen[j], genContext = g.nonCachedTokens + g.cachedTokens;
      if (tokensWithinTolerance(stepContext, genContext) && tokensWithinTolerance(step.outputTokens, g.outputTokens)) {
        aligned.set(i, g), nextUnmatched = j + 1, drift = j - i;
        break;
      }
    }
  }
  return aligned;
}
function detectTrueCompactions(effectiveContexts) {
  return effectiveContexts.map((curr, i) => {
    if (i === 0) return { isCompaction: !1, compactedTokens: 0 };
    let prev = effectiveContexts[i - 1];
    if (curr <= 0 || prev <= 0 || curr >= prev - 1e4)
      return { isCompaction: !1, compactedTokens: 0 };
    let reboundThreshold = prev * 0.85, next1 = i + 1 < effectiveContexts.length ? effectiveContexts[i + 1] : null, next2 = i + 2 < effectiveContexts.length ? effectiveContexts[i + 2] : null;
    return next1 !== null && next1 >= reboundThreshold || next2 !== null && next2 >= reboundThreshold ? { isCompaction: !1, compactedTokens: 0 } : { isCompaction: !0, compactedTokens: prev - curr };
  });
}
function getEffectiveStepContext(step) {
  return step.liveContextTokens !== null && step.liveContextTokens !== void 0 && step.liveContextTokens > 0 ? step.liveContextTokens : step.totalContextTokens;
}
function classifyCacheMiss(step, prev, isCompaction, compactedTokens) {
  let prevContext = prev ? prev.totalContextTokens : 0;
  if (!prev || prevContext <= 1e3 || step.cacheReadTokens >= prevContext * 0.8)
    return { isCacheMiss: !1, cacheMissCause: null };
  let gapMs = step.createdAtMs > 0 && prev.createdAtMs > 0 ? step.createdAtMs - prev.createdAtMs : 0;
  return step.turnIndex > prev.turnIndex && gapMs >= 240 * 1e3 ? { isCacheMiss: !0, cacheMissCause: "Idle gap expired prompt cache TTL" } : step.model && prev.model && step.model !== prev.model ? {
    isCacheMiss: !0,
    cacheMissCause: `Model changed (${prev.model} \u2192 ${step.model})`
  } : isCompaction ? {
    isCacheMiss: !0,
    cacheMissCause: `Context compaction (-${formatShortTokens(compactedTokens)})`
  } : { isCacheMiss: !0, cacheMissCause: "Prefix change or cache eviction" };
}
function summarizeStepMetrics(steps, surface, fallbackModel, autoCompactOverride) {
  let inputTokens = 0, cacheReadTokens = 0, outputTokens = 0, peakContextTokens = 0, peakLiveContextTokens = 0, peakFillRatio = 0, thinkingSum = 0, responseSum = 0, hasThinking = !1;
  for (let s of steps) {
    inputTokens += s.inputTokens, cacheReadTokens += s.cacheReadTokens, outputTokens += s.outputTokens, s.totalContextTokens > peakContextTokens && (peakContextTokens = s.totalContextTokens);
    let live = s.liveContextTokens ?? 0;
    live > peakLiveContextTokens && (peakLiveContextTokens = live);
    let effective = getEffectiveStepContext(s), limit = s.contextLimitTokens && s.contextLimitTokens > 0 ? s.contextLimitTokens : resolveStepContextLimit(s.model, null, surface, autoCompactOverride);
    if (limit > 0) {
      let ratio = effective / limit;
      ratio > peakFillRatio && (peakFillRatio = ratio);
    }
    s.thinkingTokens !== null && s.thinkingTokens !== void 0 && (hasThinking = !0, thinkingSum += s.thinkingTokens, responseSum += s.responseTokens ?? Math.max(0, s.outputTokens - s.thinkingTokens));
  }
  let latestStep = steps.length > 0 ? steps[steps.length - 1] : null, contextLimitTokens = latestStep ? latestStep.contextLimitTokens && latestStep.contextLimitTokens > 0 ? latestStep.contextLimitTokens : resolveStepContextLimit(latestStep.model, null, surface, autoCompactOverride) : resolveStepContextLimit(fallbackModel, null, surface, autoCompactOverride);
  return {
    inputTokens,
    cacheReadTokens,
    outputTokens,
    peakContextTokens,
    peakLiveContextTokens,
    peakFillRatio,
    contextLimitTokens,
    thinkingTokens: hasThinking ? thinkingSum : null,
    responseTokens: hasThinking ? responseSum : null,
    compactionCount: countCompactionEvents(steps)
  };
}
function formatDurationShort(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "0s";
  if (ms < 1e3) return `${Math.round(ms)}ms`;
  let totalSec = Math.round(ms / 1e3);
  if (totalSec < 60) return `${(ms / 1e3).toFixed(1)}s`;
  let min = Math.floor(totalSec / 60), remSec = totalSec % 60;
  if (min < 60) return `${min}m ${remSec}s`;
  let hr = Math.floor(min / 60), remMin = min % 60;
  return `${hr}h ${remMin}m`;
}
function analyzeConversation(parsed, hookEvents, meta) {
  let stepToTools = /* @__PURE__ */ new Map();
  for (let tc of parsed.toolCalls) {
    let list = stepToTools.get(tc.plannerStepIndex) ?? [];
    list.push(tc), stepToTools.set(tc.plannerStepIndex, list);
  }
  let terminationReason = null, stopOrPostEvents = hookEvents.filter(
    (h) => h.hookEventName === "Stop" || h.hookEventName === "PostInvocation"
  );
  for (let i = hookEvents.length - 1; i >= 0; i--)
    if (hookEvents[i].terminationReason) {
      terminationReason = hookEvents[i].terminationReason;
      break;
    }
  let usableHookModels = hookEvents.map((h) => ({
    tsMs: h.tsMs,
    stepIdx: h.stepIdx,
    cleanModel: typeof h.modelName == "string" ? h.modelName.trim() : ""
  })).filter((h) => {
    let lower = h.cleanModel.toLowerCase();
    return !!(lower && lower !== "auto" && lower !== "unknown");
  }), alignedGen = meta.genMetadata && meta.genMetadata.length > 0 ? alignGenMetadataToSteps(parsed.plannerSteps, meta.genMetadata) : /* @__PURE__ */ new Map(), resolvedPlannerSteps = parsed.plannerSteps.map((step, i) => {
    let trimmed = typeof step.model == "string" ? step.model.trim() : "", isExactTranscriptModel = step.modelSource === "transcript" && trimmed.length > 0 && trimmed !== "unknown" || step.modelSource === void 0 && trimmed.length > 0 && trimmed !== "unknown", genStep = alignedGen.get(i);
    if (isExactTranscriptModel)
      return { ...step, model: trimmed, genStep };
    let hookMatchModel = null, bestStepTs = Number.NEGATIVE_INFINITY;
    for (let hm of usableHookModels)
      hm.stepIdx === step.stepIndex && hm.tsMs >= bestStepTs && (bestStepTs = hm.tsMs, hookMatchModel = hm.cleanModel);
    if (!hookMatchModel && step.createdAtMs > 0) {
      let bestTimeTs = Number.NEGATIVE_INFINITY;
      for (let hm of usableHookModels)
        hm.tsMs > 0 && hm.tsMs <= step.createdAtMs + 5e3 && hm.tsMs >= bestTimeTs && (bestTimeTs = hm.tsMs, hookMatchModel = hm.cleanModel);
    }
    let resolvedModel = hookMatchModel ?? (step.modelSource === "settings_change" && trimmed && trimmed !== "unknown" ? trimmed : "unknown");
    return (!resolvedModel || resolvedModel === "unknown") && genStep?.resolvedModel && (resolvedModel = genStep.resolvedModel), { ...step, model: resolvedModel, genStep };
  }), effectiveContexts = resolvedPlannerSteps.map((step) => {
    let live = step.genStep?.liveContextTokens;
    return live != null && live > 0 ? live : step.totalContextTokens;
  }), compactions = detectTrueCompactions(effectiveContexts), plannerStepsAnalyzed = [];
  for (let i = 0; i < resolvedPlannerSteps.length; i++) {
    let step = resolvedPlannerSteps[i], prev = i > 0 ? resolvedPlannerSteps[i - 1] : null, { isCompaction, compactedTokens } = compactions[i], { isCacheMiss, cacheMissCause } = classifyCacheMiss(
      step,
      prev,
      isCompaction,
      compactedTokens
    ), gen = step.genStep, liveContextTokens = gen?.liveContextTokens ?? null, contextLimitTokens = resolveStepContextLimit(
      step.model,
      gen?.contextLimitTokens ?? null,
      meta.surface,
      meta.autoCompactOverride
    ), thinkingTokens = gen?.thinkingTokens ?? null, responseTokens = gen !== void 0 ? gen.responseTokens ?? (gen.thinkingTokens !== null ? Math.max(0, step.outputTokens - gen.thinkingTokens) : null) : null, hitDenom = step.inputTokens + step.cacheReadTokens;
    plannerStepsAnalyzed.push({
      stepIndex: step.stepIndex,
      turnIndex: step.turnIndex,
      model: step.model,
      createdAtMs: step.createdAtMs,
      completedAtMs: null,
      modelDurationMs: 0,
      inputTokens: step.inputTokens,
      cacheReadTokens: step.cacheReadTokens,
      outputTokens: step.outputTokens,
      totalContextTokens: step.totalContextTokens,
      cacheHitRatio: hitDenom > 0 ? step.cacheReadTokens / hitDenom : 0,
      isCacheMiss,
      cacheMissCause,
      thinkingChars: step.thinkingChars,
      contentChars: step.contentChars,
      toolCallCount: step.toolCallCount,
      status: step.status,
      attributedSummary: i === 0 ? "System prompt & initial request" : "",
      liveContextTokens,
      contextLimitTokens,
      thinkingTokens,
      responseTokens,
      isCompaction,
      compactedTokens,
      attributionNote: ""
    });
  }
  let remainingStepsAfter = new Array(plannerStepsAnalyzed.length).fill(0);
  for (let i = 0; i < plannerStepsAnalyzed.length; i++) {
    let count = 0;
    for (let j = i + 1; j < plannerStepsAnalyzed.length && !plannerStepsAnalyzed[j].isCacheMiss; j++)
      count += 1;
    remainingStepsAfter[i] = count;
  }
  let analyzedTools = parsed.toolCalls.map((tc) => ({
    stepIndex: tc.stepIndex,
    plannerStepIndex: tc.plannerStepIndex,
    turnIndex: tc.turnIndex,
    toolCallId: tc.toolCallId,
    toolName: tc.toolName,
    category: tc.category,
    mcpServer: tc.mcpServer,
    skillName: tc.skillName,
    skillPlugin: tc.skillPlugin,
    targetPath: tc.targetPath,
    childConversationId: tc.childConversationId,
    childConversationIds: tc.childConversationIds,
    childLinks: tc.childLinks,
    startedAtMs: tc.startedAtMs,
    completedAtMs: tc.completedAtMs,
    durationMs: tc.durationMs,
    argsPreview: tc.argsPreview,
    resultBytes: tc.resultBytes,
    estResultTokens: tc.estResultTokens,
    attributedInputTokens: 0,
    compoundedCacheTokens: 0,
    isError: tc.isError,
    errorPreview: tc.errorPreview,
    exitCode: tc.exitCode ?? null,
    errorTriage: tc.errorTriage ?? null,
    agentTake: tc.agentTake ?? null
  })), toolsByPlanner = /* @__PURE__ */ new Map();
  for (let tc of analyzedTools) {
    let arr = toolsByPlanner.get(tc.plannerStepIndex) ?? [];
    arr.push(tc), toolsByPlanner.set(tc.plannerStepIndex, arr);
  }
  for (let i = 1; i < plannerStepsAnalyzed.length; i++) {
    let curr = plannerStepsAnalyzed[i], prev = plannerStepsAnalyzed[i - 1], prevTools = toolsByPlanner.get(prev.stepIndex) ?? [], promptEstTokens = 0;
    if (curr.turnIndex > prev.turnIndex) {
      let turn = parsed.turns.find((t) => t.turnIndex === curr.turnIndex);
      turn && (promptEstTokens = Math.ceil(turn.promptBytes / 4));
    }
    let totalToolEst = prevTools.reduce((sum, tc) => sum + tc.estResultTokens, 0), attributablePool = curr.isCacheMiss ? Math.min(curr.inputTokens, totalToolEst + promptEstTokens) : curr.inputTokens, denom = totalToolEst + promptEstTokens, carryMultiplier = remainingStepsAfter[i];
    if (prevTools.length > 0 && denom > 0 && attributablePool > 0) {
      let toolShare = attributablePool * (totalToolEst / denom);
      for (let tc of prevTools) {
        let share = totalToolEst > 0 ? Math.round(toolShare * (tc.estResultTokens / totalToolEst)) : 0;
        tc.attributedInputTokens = share, tc.compoundedCacheTokens = share * carryMultiplier;
      }
      let topTool = [...prevTools].sort(
        (a, b) => b.attributedInputTokens - a.attributedInputTokens
      )[0];
      curr.attributedSummary = curr.isCacheMiss ? `${curr.cacheMissCause ?? "Cache miss"} (+${formatShortTokens(curr.inputTokens)} uncached)` : `Driven by ${topTool.skillName ?? topTool.toolName} (+${formatShortTokens(topTool.attributedInputTokens)})`;
    } else curr.isCacheMiss ? curr.attributedSummary = curr.cacheMissCause ?? "Cache miss / reset" : curr.turnIndex > prev.turnIndex ? curr.attributedSummary = "User follow-up prompt" : curr.attributedSummary = "Model continuation";
  }
  let consumedHookIds = /* @__PURE__ */ new Set(), extraApprovalIdleMs = 0;
  for (let i = 0; i < plannerStepsAnalyzed.length; i++) {
    let step = plannerStepsAnalyzed[i], tools = toolsByPlanner.get(step.stepIndex) ?? [], nextStep = i + 1 < plannerStepsAnalyzed.length ? plannerStepsAnalyzed[i + 1] : null, estFallbackMs = Math.max(
      400,
      Math.min(18e4, Math.round(step.outputTokens / 65 * 1e3))
    );
    if (tools.length > 0) {
      let validStarts = tools.map((t) => t.startedAtMs).filter((ms) => ms !== null && ms > 0), firstToolStart = validStarts.length > 0 ? Math.min(...validStarts) : null;
      if (firstToolStart !== null && step.createdAtMs > 0 && firstToolStart >= step.createdAtMs) {
        let rawGap = firstToolStart - step.createdAtMs;
        rawGap > 3e5 ? (step.modelDurationMs = estFallbackMs, extraApprovalIdleMs += rawGap - estFallbackMs, step.completedAtMs = step.createdAtMs + estFallbackMs) : (step.modelDurationMs = rawGap, step.completedAtMs = firstToolStart);
      } else
        step.modelDurationMs = estFallbackMs, step.completedAtMs = step.createdAtMs > 0 ? step.createdAtMs + estFallbackMs : null;
    } else {
      let nextTurn = parsed.turns.find((t) => t.turnIndex === step.turnIndex + 1), upperBound = Math.min(
        nextStep && nextStep.createdAtMs > step.createdAtMs ? nextStep.createdAtMs : Number.POSITIVE_INFINITY,
        nextTurn && nextTurn.createdAtMs > step.createdAtMs ? nextTurn.createdAtMs : Number.POSITIVE_INFINITY,
        step.createdAtMs > 0 ? step.createdAtMs + 3e5 : Number.POSITIVE_INFINITY
      ), hookMatch = stopOrPostEvents.find(
        (h) => !consumedHookIds.has(h.id) && step.createdAtMs > 0 && h.tsMs >= step.createdAtMs && h.tsMs <= upperBound && (!nextStep || nextStep.createdAtMs <= step.createdAtMs || h.tsMs <= nextStep.createdAtMs)
      );
      hookMatch && step.createdAtMs > 0 ? (consumedHookIds.add(hookMatch.id), step.modelDurationMs = Math.max(
        100,
        Math.min(3e5, hookMatch.tsMs - step.createdAtMs)
      ), step.completedAtMs = hookMatch.tsMs) : (step.modelDurationMs = estFallbackMs, step.completedAtMs = step.createdAtMs > 0 ? step.createdAtMs + estFallbackMs : null);
    }
  }
  let turnRecords = [], prevTurnEndMs = 0;
  for (let tIdx = 0; tIdx < parsed.turns.length; tIdx++) {
    let t = parsed.turns[tIdx], tSteps = plannerStepsAnalyzed.filter((s) => s.turnIndex === t.turnIndex), tTools = analyzedTools.filter((tc) => tc.turnIndex === t.turnIndex), modelMs2 = tSteps.reduce((sum, s) => sum + s.modelDurationMs, 0), toolIntervals = tTools.filter(
      (tc) => !isIdleWaitTool(tc.toolName) && tc.startedAtMs !== null && tc.startedAtMs > 0
    ).map((tc) => ({
      start: tc.startedAtMs,
      end: Math.max(tc.startedAtMs, tc.completedAtMs ?? tc.startedAtMs + tc.durationMs)
    })), toolWallMs2 = mergeIntervalsWallMs(toolIntervals), activeMs2 = modelMs2 + toolWallMs2, startCandidates = [
      t.createdAtMs,
      ...tSteps.map((s) => s.createdAtMs).filter((ms) => ms > 0)
    ].filter((ms) => ms > 0), startedAtMs2 = startCandidates.length > 0 ? Math.min(...startCandidates) : 0, endCandidates = [
      startedAtMs2,
      ...tSteps.map((s) => s.completedAtMs ?? s.createdAtMs).filter((ms) => ms > 0),
      ...tTools.map((tc) => tc.completedAtMs ?? tc.startedAtMs ?? 0).filter((ms) => ms > 0)
    ].filter((ms) => ms > 0), endedAtMs2 = endCandidates.length > 0 ? Math.max(...endCandidates) : startedAtMs2, userIdleBeforeMs = tIdx > 0 && prevTurnEndMs > 0 && startedAtMs2 > prevTurnEndMs ? startedAtMs2 - prevTurnEndMs : 0;
    prevTurnEndMs = endedAtMs2;
    let inputTokens = tSteps.reduce((sum, s) => sum + s.inputTokens, 0), cacheReadTokens = tSteps.reduce((sum, s) => sum + s.cacheReadTokens, 0), outputTokens = tSteps.reduce((sum, s) => sum + s.outputTokens, 0), denom = inputTokens + cacheReadTokens;
    turnRecords.push({
      turnIndex: t.turnIndex,
      promptPreview: t.promptPreview,
      slashCommand: t.slashCommand,
      startedAtMs: startedAtMs2,
      endedAtMs: endedAtMs2,
      activeMs: activeMs2,
      modelMs: modelMs2,
      toolWallMs: toolWallMs2,
      userIdleBeforeMs,
      inputTokens,
      cacheReadTokens,
      outputTokens,
      cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0
    });
  }
  let filesMap = /* @__PURE__ */ new Map();
  for (let tc of analyzedTools) {
    if (!tc.targetPath) continue;
    let existing = filesMap.get(tc.targetPath) ?? {
      path: tc.targetPath,
      reads: 0,
      edits: 0,
      creates: 0,
      totalBytesRead: 0,
      directTokens: 0,
      compoundedCacheTokens: 0,
      lastTouchedAtMs: 0
    };
    tc.toolName === "write_file" ? existing.creates += 1 : tc.toolName === "edit_file" || tc.toolName === "replace_file_content" || tc.toolName === "multi_replace_file_content" ? existing.edits += 1 : (existing.reads += 1, existing.totalBytesRead += tc.resultBytes), existing.directTokens += tc.attributedInputTokens, existing.compoundedCacheTokens += tc.compoundedCacheTokens;
    let touchTs = tc.completedAtMs ?? tc.startedAtMs ?? 0;
    touchTs > existing.lastTouchedAtMs && (existing.lastTouchedAtMs = touchTs), filesMap.set(tc.targetPath, existing);
  }
  let filesTouched = Array.from(filesMap.values()).sort(
    (a, b) => b.compoundedCacheTokens + b.directTokens - (a.compoundedCacheTokens + a.directTokens)
  ), lastFallbackModel = parsed.models.length > 0 ? parsed.models[parsed.models.length - 1] : "", stepMetrics = summarizeStepMetrics(
    plannerStepsAnalyzed,
    meta.surface,
    lastFallbackModel,
    meta.autoCompactOverride
  ), modelMs = turnRecords.reduce((s, t) => s + t.modelMs, 0), toolWallMs = turnRecords.reduce((s, t) => s + t.toolWallMs, 0), toolSumMs = analyzedTools.filter((tc) => !isIdleWaitTool(tc.toolName)).reduce((s, tc) => s + tc.durationMs, 0), userIdleMs = turnRecords.reduce((s, t) => s + t.userIdleBeforeMs, 0) + extraApprovalIdleMs, startedAtMs = turnRecords.length > 0 && turnRecords[0].startedAtMs > 0 ? turnRecords[0].startedAtMs : parsed.startedAtMs, endedAtMs = turnRecords.length > 0 ? Math.max(parsed.endedAtMs, ...turnRecords.map((t) => t.endedAtMs)) : parsed.endedAtMs, rawActiveMs = modelMs + toolWallMs, wallClockMs = endedAtMs > startedAtMs ? endedAtMs - startedAtMs : rawActiveMs, activeMs = wallClockMs > 0 ? Math.min(rawActiveMs, wallClockMs) : rawActiveMs, errorCount = analyzedTools.filter((t) => t.isError).length, skillsUsed = Array.from(
    new Set(
      analyzedTools.map((t) => t.skillName).filter((s) => typeof s == "string" && s.length > 0)
    )
  ).sort(), diagnostics = buildDiagnostics(
    plannerStepsAnalyzed,
    analyzedTools,
    filesTouched
  ), promptTitle = parsed.title, hasExplicitPrompt = parsed.hasExplicitUserPrompt ?? !0;
  if (!hasExplicitPrompt || promptTitle === parsed.conversationId.slice(0, 8)) {
    let roleOrType = meta.subagentRole || meta.subagentType;
    roleOrType && parsed.systemTaskPreview ? promptTitle = `${roleOrType} \u2014 ${parsed.systemTaskPreview}`.slice(0, 80) : roleOrType ? promptTitle = roleOrType : parsed.systemTaskPreview && (promptTitle = parsed.systemTaskPreview.slice(0, 76));
  }
  let firstPromptPreview = hasExplicitPrompt && parsed.title && parsed.title !== parsed.conversationId.slice(0, 8) ? parsed.title : null, cleanSidebarTitle = !meta.parentConversationId && typeof meta.sidebarTitle == "string" && meta.sidebarTitle.trim() ? meta.sidebarTitle.trim() : null, title = cleanSidebarTitle ?? promptTitle, titleSource = cleanSidebarTitle ? "sidebar" : "prompt", resolvedModels = plannerStepsAnalyzed.length > 0 ? Array.from(
    new Set(
      plannerStepsAnalyzed.map((p) => p.model).filter((m) => m && m !== "unknown")
    )
  ) : parsed.models;
  return {
    conversationId: parsed.conversationId,
    title,
    titleSource,
    firstPromptPreview,
    surface: meta.surface,
    transcriptPath: parsed.transcriptPath,
    projectPath: meta.projectPath,
    projectSource: meta.projectSource,
    parentConversationId: meta.parentConversationId,
    subagentRole: meta.subagentRole,
    subagentType: meta.subagentType,
    swarmRole: meta.swarmRole ?? null,
    swarmTitle: meta.swarmTitle ?? null,
    swarmTasks: meta.swarmTasks,
    startedAtMs,
    endedAtMs,
    terminationReason,
    models: resolvedModels,
    slashCommands: parsed.slashCommands,
    skillsUsed,
    hasLiveHooks: hookEvents.length > 0,
    hasTokenTelemetry: parsed.hasTokenTelemetry ?? parsed.plannerSteps.length > 0,
    inputTokens: stepMetrics.inputTokens,
    cacheReadTokens: stepMetrics.cacheReadTokens,
    outputTokens: stepMetrics.outputTokens,
    peakContextTokens: stepMetrics.peakContextTokens,
    telemetrySource: meta.telemetrySource ?? "transcript",
    contextLimitTokens: stepMetrics.contextLimitTokens,
    peakLiveContextTokens: stepMetrics.peakLiveContextTokens,
    peakFillRatio: stepMetrics.peakFillRatio,
    thinkingTokens: stepMetrics.thinkingTokens,
    responseTokens: stepMetrics.responseTokens,
    compactionCount: stepMetrics.compactionCount,
    runStatus: meta.runStatus ?? "idle",
    lifecycleStatus: meta.lifecycleStatus ?? "active",
    dbMtimeMs: meta.dbMtimeMs ?? 0,
    dbWalSize: meta.dbWalSize ?? 0,
    activeMs,
    modelMs,
    toolWallMs,
    toolSumMs,
    userIdleMs,
    wallClockMs,
    errorCount,
    turns: turnRecords,
    plannerSteps: plannerStepsAnalyzed.map(({ attributionNote: _unused, ...rest }) => rest),
    toolCalls: analyzedTools,
    diagnostics,
    filesTouched,
    modelUnavailableErrors: parsed.modelUnavailableErrors ?? [],
    indexedAtMs: Date.now()
  };
}
function analyzeDbOnlyConversation(input) {
  let rawSteps = [...input.genMetadata].sort((a, b) => a.idx - b.idx).map((g) => {
    let model = g.resolvedModel && g.resolvedModel.trim() || g.modelSlug && g.modelSlug.trim() || "unknown", totalContextTokens = g.nonCachedTokens + g.cachedTokens;
    return {
      gen: g,
      stepIndex: g.idx,
      turnIndex: 0,
      model,
      createdAtMs: 0,
      inputTokens: g.nonCachedTokens,
      cacheReadTokens: g.cachedTokens,
      outputTokens: g.outputTokens,
      totalContextTokens
    };
  }), effectiveContexts = rawSteps.map((s) => {
    let live = s.gen.liveContextTokens;
    return live != null && live > 0 ? live : s.totalContextTokens;
  }), compactions = detectTrueCompactions(effectiveContexts), plannerSteps = [];
  for (let i = 0; i < rawSteps.length; i++) {
    let s = rawSteps[i], prev = i > 0 ? rawSteps[i - 1] : null, { isCompaction, compactedTokens } = compactions[i], { isCacheMiss, cacheMissCause } = classifyCacheMiss(
      s,
      prev,
      isCompaction,
      compactedTokens
    ), hitDenom = s.inputTokens + s.cacheReadTokens, contextLimitTokens = resolveStepContextLimit(
      s.model,
      s.gen.contextLimitTokens,
      input.surface,
      input.autoCompactOverride
    ), thinkingTokens = s.gen.thinkingTokens ?? null, responseTokens = s.gen.responseTokens ?? (thinkingTokens !== null ? Math.max(0, s.outputTokens - thinkingTokens) : null), attributedSummary = "Model continuation";
    i === 0 ? attributedSummary = "System prompt & initial request" : isCacheMiss && (attributedSummary = `${cacheMissCause ?? "Cache miss"} (+${formatShortTokens(s.inputTokens)} uncached)`), plannerSteps.push({
      stepIndex: s.stepIndex,
      turnIndex: 0,
      model: s.model,
      createdAtMs: 0,
      completedAtMs: null,
      modelDurationMs: Math.max(0, s.gen.modelDurationMs ?? 0),
      inputTokens: s.inputTokens,
      cacheReadTokens: s.cacheReadTokens,
      outputTokens: s.outputTokens,
      totalContextTokens: s.totalContextTokens,
      cacheHitRatio: hitDenom > 0 ? s.cacheReadTokens / hitDenom : 0,
      isCacheMiss,
      cacheMissCause,
      thinkingChars: 0,
      contentChars: 0,
      toolCallCount: 0,
      status: "DONE",
      attributedSummary,
      liveContextTokens: s.gen.liveContextTokens ?? null,
      contextLimitTokens,
      thinkingTokens,
      responseTokens,
      isCompaction,
      compactedTokens
    });
  }
  let stepMetrics = summarizeStepMetrics(
    plannerSteps,
    input.surface,
    "",
    input.autoCompactOverride
  ), modelMs = plannerSteps.reduce((sum, p) => sum + p.modelDurationMs, 0), activeMs = modelMs, wallClockMs = input.startedAtMs > 0 && input.endedAtMs > input.startedAtMs ? input.endedAtMs - input.startedAtMs : activeMs, models = Array.from(
    new Set(plannerSteps.map((p) => p.model).filter((m) => m && m !== "unknown"))
  ), diagnostics = buildDiagnostics(plannerSteps, [], []), title = input.title && input.title.trim() ? input.title.trim() : input.conversationId.slice(0, 8);
  return {
    conversationId: input.conversationId,
    title,
    titleSource: input.title && input.title.trim() ? "sidebar" : "prompt",
    firstPromptPreview: null,
    surface: input.surface,
    transcriptPath: input.dbPath,
    projectPath: input.projectPath,
    projectSource: input.projectSource,
    parentConversationId: input.parentConversationId,
    subagentRole: input.subagentRole,
    subagentType: input.subagentType,
    swarmRole: null,
    swarmTitle: null,
    startedAtMs: input.startedAtMs,
    endedAtMs: input.endedAtMs,
    terminationReason: null,
    models,
    slashCommands: [],
    skillsUsed: [],
    hasLiveHooks: !1,
    hasTokenTelemetry: plannerSteps.length > 0,
    inputTokens: stepMetrics.inputTokens,
    cacheReadTokens: stepMetrics.cacheReadTokens,
    outputTokens: stepMetrics.outputTokens,
    peakContextTokens: stepMetrics.peakContextTokens,
    telemetrySource: "db_only",
    contextLimitTokens: stepMetrics.contextLimitTokens,
    peakLiveContextTokens: stepMetrics.peakLiveContextTokens,
    peakFillRatio: stepMetrics.peakFillRatio,
    thinkingTokens: stepMetrics.thinkingTokens,
    responseTokens: stepMetrics.responseTokens,
    compactionCount: stepMetrics.compactionCount,
    runStatus: input.runStatus,
    lifecycleStatus: input.lifecycleStatus ?? "active",
    dbMtimeMs: input.dbMtimeMs,
    dbWalSize: input.dbWalSize,
    activeMs,
    modelMs,
    toolWallMs: 0,
    toolSumMs: 0,
    userIdleMs: 0,
    wallClockMs,
    errorCount: 0,
    turns: [],
    plannerSteps,
    toolCalls: [],
    diagnostics,
    filesTouched: [],
    modelUnavailableErrors: [],
    indexedAtMs: Date.now()
  };
}
function buildDiagnostics(plannerSteps, toolCalls, filesTouched) {
  let findings = [], topTokenTools = [...toolCalls].filter((tc) => tc.attributedInputTokens > 0 || tc.compoundedCacheTokens > 0).sort(
    (a, b) => b.attributedInputTokens + b.compoundedCacheTokens - (a.attributedInputTokens + a.compoundedCacheTokens)
  ).slice(0, 5);
  for (let tc of topTokenTools) {
    let label = tc.skillName ? `Skill: ${tc.skillName}` : tc.mcpServer ? `MCP ${tc.mcpServer}: ${tc.toolName}` : `${tc.toolName}${tc.targetPath ? ` (${pathBaseName(tc.targetPath)})` : ""}`;
    findings.push({
      id: `tok-${tc.stepIndex}-${tc.toolName}`,
      severity: tc.compoundedCacheTokens > 25e3 ? "warning" : "info",
      category: "token_driver",
      title: `Token driver: ${label}`,
      detail: `${(tc.resultBytes / 1024).toFixed(1)} KB output added ~${formatShortTokens(tc.attributedInputTokens)} direct input tokens and ~${formatShortTokens(tc.compoundedCacheTokens)} compounded cache reads.`,
      stepIndex: tc.stepIndex,
      turnIndex: tc.turnIndex,
      impactTokens: tc.attributedInputTokens + tc.compoundedCacheTokens,
      impactMs: tc.durationMs,
      citation: `Step ${tc.stepIndex} (Turn ${tc.turnIndex + 1})`
    });
  }
  for (let step of plannerSteps)
    step.isCacheMiss && findings.push({
      id: `miss-${step.stepIndex}`,
      severity: "warning",
      category: "cache_miss",
      title: `Cache miss at Step ${step.stepIndex}`,
      detail: `${step.cacheMissCause ?? "Prompt cache reset"} \u2014 ${formatShortTokens(step.inputTokens)} uncached input tokens (${Math.round(step.cacheHitRatio * 100)}% cache hit).`,
      stepIndex: step.stepIndex,
      turnIndex: step.turnIndex,
      impactTokens: step.inputTokens,
      impactMs: step.modelDurationMs,
      citation: `Planner Step ${step.stepIndex}`
    });
  let slowestCandidates = [];
  for (let tc of toolCalls)
    tc.durationMs >= 1500 && !isIdleWaitTool(tc.toolName) && slowestCandidates.push({
      id: `slow-tc-${tc.stepIndex}-${tc.toolName}`,
      title: `Slow tool: ${tc.toolName}${tc.argsPreview ? ` (${tc.argsPreview.slice(0, 48)})` : ""}`,
      detail: `Took ${formatDurationShort(tc.durationMs)}${tc.isError ? " and exited with an error" : ""}.`,
      stepIndex: tc.stepIndex,
      turnIndex: tc.turnIndex,
      ms: tc.durationMs
    });
  for (let ps of plannerSteps)
    if (ps.modelDurationMs >= 3e3) {
      let outputNote = ps.thinkingTokens !== null && ps.thinkingTokens !== void 0 ? `(${formatShortTokens(ps.thinkingTokens)} thinking \xB7 ${formatShortTokens(
        ps.responseTokens ?? Math.max(0, ps.outputTokens - ps.thinkingTokens)
      )} reply)` : `(${formatShortTokens(ps.outputTokens)} output tokens)`;
      slowestCandidates.push({
        id: `slow-ps-${ps.stepIndex}`,
        title: `Long model step: ${ps.model} (Step ${ps.stepIndex})`,
        detail: `Model thinking/generation took ${formatDurationShort(ps.modelDurationMs)} ${outputNote}.`,
        stepIndex: ps.stepIndex,
        turnIndex: ps.turnIndex,
        ms: ps.modelDurationMs
      });
    }
  slowestCandidates.sort((a, b) => b.ms - a.ms).slice(0, 5).forEach((item) => {
    findings.push({
      id: item.id,
      severity: item.ms >= 1e4 ? "warning" : "info",
      category: "slow_step",
      title: item.title,
      detail: item.detail,
      stepIndex: item.stepIndex,
      turnIndex: item.turnIndex,
      impactTokens: null,
      impactMs: item.ms,
      citation: `Step ${item.stepIndex}`
    });
  });
  for (let f of filesTouched)
    f.reads >= 3 && findings.push({
      id: `reread-${f.path}`,
      severity: "info",
      category: "repeated_read",
      title: `Repeated reads: ${pathBaseName(f.path)} (${f.reads}\xD7)`,
      detail: `${f.path} was read ${f.reads} times (${(f.totalBytesRead / 1024).toFixed(1)} KB total), contributing ~${formatShortTokens(f.directTokens)} direct tokens.`,
      stepIndex: null,
      turnIndex: null,
      impactTokens: f.directTokens,
      impactMs: null,
      citation: f.path
    });
  for (let tc of toolCalls)
    tc.isError && findings.push({
      id: `err-${tc.stepIndex}-${tc.toolName}`,
      severity: "critical",
      category: "error_retry",
      title: `Tool error: ${tc.toolName} at Step ${tc.stepIndex}`,
      detail: tc.errorPreview ?? "Tool reported an execution error.",
      stepIndex: tc.stepIndex,
      turnIndex: tc.turnIndex,
      impactTokens: tc.attributedInputTokens,
      impactMs: tc.durationMs,
      citation: `Step ${tc.stepIndex}`
    });
  if (plannerSteps.length > 0) {
    let switchCount = 0, missCount = 0, missUncachedTokens = 0, firstSwitch = null, modelTotals = /* @__PURE__ */ new Map();
    for (let i = 0; i < plannerSteps.length; i++) {
      let ps = plannerSteps[i], normModel = (ps.model || "").trim() || "unknown", curTotals = modelTotals.get(normModel) ?? { tokens: 0, steps: 0 };
      curTotals.tokens += ps.inputTokens + ps.cacheReadTokens + ps.outputTokens, curTotals.steps += 1, modelTotals.set(normModel, curTotals), i > 0 && ((plannerSteps[i - 1].model || "").trim() || "unknown") !== normModel && (switchCount += 1, firstSwitch || (firstSwitch = { stepIndex: ps.stepIndex, turnIndex: ps.turnIndex }), ps.isCacheMiss && (missCount += 1, missUncachedTokens += ps.inputTokens));
    }
    if (switchCount > 0 && firstSwitch) {
      let grandTokens = Array.from(modelTotals.values()).reduce(
        (sum, v) => sum + v.tokens,
        0
      ), grandSteps = plannerSteps.length, mixParts = Array.from(modelTotals.entries()).sort((a, b) => b[1].tokens - a[1].tokens || b[1].steps - a[1].steps).slice(0, 4).map(([model, v]) => `${grandTokens > 0 ? Math.round(v.tokens / grandTokens * 100) : Math.round(v.steps / grandSteps * 100)}% ${model}`), missNote = missCount > 0 ? `${missCount} switch(es) triggered a prompt cache miss (+${formatShortTokens(missUncachedTokens)} uncached input).` : "All switches preserved prompt cache.";
      findings.push({
        id: "model-split-summary",
        severity: missCount > 0 ? "warning" : "info",
        category: "model_split",
        title: `Orchestrator switched models ${switchCount}\xD7 across ${modelTotals.size} models`,
        detail: `Model mix${grandTokens > 0 ? "" : " (by steps)"}: ${mixParts.join(", ")} \xB7 ${missNote}`,
        stepIndex: firstSwitch.stepIndex,
        turnIndex: firstSwitch.turnIndex,
        impactTokens: missUncachedTokens > 0 ? missUncachedTokens : null,
        impactMs: null,
        citation: `Step ${firstSwitch.stepIndex}`
      });
    }
  }
  return findings;
}
function aggregateSkillToolMetrics(toolCalls, plannerSteps, pricingRules) {
  let stepModelMap = /* @__PURE__ */ new Map();
  for (let ps of plannerSteps)
    stepModelMap.set(ps.stepIndex, ps.model);
  let map = /* @__PURE__ */ new Map();
  for (let tc of toolCalls) {
    let category = "Tool", name = tc.toolName, pluginOrServer = null;
    if (tc.category === "skill" && tc.skillName)
      category = "Skill", name = tc.skillName, pluginOrServer = tc.skillPlugin;
    else if (tc.category === "mcp")
      category = "MCP", pluginOrServer = tc.mcpServer, name = tc.mcpServer ? `${tc.mcpServer}:${tc.toolName}` : tc.toolName;
    else if (tc.category === "subagent") {
      category = "Subagent";
      let roleMatch = tc.argsPreview.match(/Role:\s*([^|]+)/i), typeMatch = tc.argsPreview.match(/Type:\s*([^|]+)/i);
      name = roleMatch?.[1]?.trim() || typeMatch?.[1]?.trim() || tc.toolName, pluginOrServer = typeMatch?.[1]?.trim() ?? null;
    }
    let key = `${category}:${name}`, entry = map.get(key) ?? {
      key,
      name,
      category,
      pluginOrServer,
      calls: 0,
      errors: 0,
      totalDurationMs: 0,
      resultBytes: 0,
      directTokens: 0,
      compoundedCacheTokens: 0,
      estimatedCostUsd: null,
      costKnown: !1,
      costAcc: 0,
      intervals: [],
      unplacedDurationMs: 0,
      errorSamplesMap: /* @__PURE__ */ new Map()
    };
    entry.calls += 1, tc.isError && (entry.errors += 1, addErrorSample(
      entry.errorSamplesMap,
      {
        message: normalizeErrorSampleMessage(tc.errorPreview),
        toolName: tc.toolName,
        target: formatErrorSampleTarget(tc),
        count: 1,
        ...tc.errorTriage?.headline ? { headline: tc.errorTriage.headline } : {},
        ...tc.errorTriage?.searchQuery ? { searchQuery: tc.errorTriage.searchQuery } : {},
        ...tc.conversationId ? { conversationId: tc.conversationId } : {},
        ...tc.conversationTitle ? { conversationTitle: tc.conversationTitle } : {},
        stepIndex: tc.stepIndex
      },
      !1
    )), tc.startedAtMs !== null && tc.startedAtMs > 0 ? entry.intervals.push({
      start: tc.startedAtMs,
      end: Math.max(
        tc.startedAtMs,
        tc.completedAtMs ?? tc.startedAtMs + tc.durationMs
      )
    }) : entry.unplacedDurationMs += tc.durationMs, entry.resultBytes += tc.resultBytes, entry.directTokens += tc.attributedInputTokens, entry.compoundedCacheTokens += tc.compoundedCacheTokens;
    let model = stepModelMap.get(tc.plannerStepIndex) ?? "", stepEst = estimateStepCost(
      {
        inputTokens: tc.attributedInputTokens,
        cacheReadTokens: tc.compoundedCacheTokens,
        outputTokens: 0
      },
      model,
      pricingRules
    );
    !stepEst.unpriced && stepEst.totalUsd !== null && (entry.costKnown = !0, entry.costAcc += stepEst.totalUsd), map.set(key, entry);
  }
  return Array.from(map.values()).map(
    ({
      costKnown,
      costAcc,
      intervals,
      unplacedDurationMs,
      errorSamplesMap,
      ...rest
    }) => {
      let samples = finalizeErrorSamples(errorSamplesMap, 3);
      return {
        ...rest,
        ...samples.length > 0 ? { errorSamples: samples } : {},
        totalDurationMs: mergeIntervalsWallMs(intervals) + unplacedDurationMs,
        estimatedCostUsd: costKnown ? costAcc : null
      };
    }
  ).sort(
    (a, b) => b.compoundedCacheTokens + b.directTokens - (a.compoundedCacheTokens + a.directTokens) || b.totalDurationMs - a.totalDurationMs
  );
}
var PROJECT_NAME_TTL_MS = 3e4, projectNameCache = /* @__PURE__ */ new Map();
function readTextSafe2(filePath) {
  if (!filePath || isUnsafeRemotePath(filePath)) return null;
  try {
    return !fs4.existsSync(filePath) || !fs4.statSync(filePath).isFile() ? null : fs4.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}
function extractTomlSectionName(content, targetSections) {
  let currentSection = "";
  for (let rawLine of content.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    let secMatch = line.match(/^\[([^\]]+)\]/);
    if (secMatch) {
      currentSection = secMatch[1].trim();
      continue;
    }
    if (targetSections.includes(currentSection)) {
      let nameMatch = line.match(/^name\s*=\s*["']([^"']+)["']/);
      if (nameMatch && nameMatch[1].trim())
        return nameMatch[1].trim();
    }
  }
  return null;
}
function extractOriginRepoNameFromConfig(configText) {
  let inOrigin = !1;
  for (let rawLine of configText.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!(!line || line.startsWith("#") || line.startsWith(";"))) {
      if (line.startsWith("[")) {
        inOrigin = /^\[remote\s+"origin"\]$/i.test(line);
        continue;
      }
      if (inOrigin) {
        let urlMatch = line.match(/^url\s*=\s*(.+)$/);
        if (urlMatch) {
          let cleaned = urlMatch[1].trim().replace(/\/+$/, "").replace(/\.git$/i, ""), sepIdx = Math.max(
            cleaned.lastIndexOf("/"),
            cleaned.lastIndexOf(":")
          ), repo = sepIdx >= 0 ? cleaned.slice(sepIdx + 1).trim() : cleaned;
          if (repo) return repo;
        }
      }
    }
  }
  return null;
}
function resolveGitOriginRepoName(projectPath) {
  if (!projectPath || isUnsafeRemotePath(projectPath)) return null;
  let dotGit = path3.join(projectPath, ".git");
  try {
    if (!fs4.existsSync(dotGit)) return null;
    let st = fs4.statSync(dotGit), configCandidates = [];
    if (st.isDirectory())
      configCandidates.push(path3.join(dotGit, "config"));
    else if (st.isFile()) {
      let gitDirMatch = fs4.readFileSync(dotGit, "utf8").match(/^gitdir:\s*(.+)$/im);
      if (gitDirMatch) {
        let rawGitDir = gitDirMatch[1].trim();
        if (!rawGitDir || isUnsafeRemotePath(rawGitDir)) return null;
        let resolvedGitDir = path3.resolve(projectPath, rawGitDir);
        if (isUnsafeRemotePath(resolvedGitDir)) return null;
        configCandidates.push(path3.join(resolvedGitDir, "config"));
        let commonDirText = readTextSafe2(path3.join(resolvedGitDir, "commondir"));
        if (commonDirText && commonDirText.trim()) {
          let rawCommon = commonDirText.trim();
          if (!isUnsafeRemotePath(rawCommon)) {
            let commonDir = path3.resolve(resolvedGitDir, rawCommon);
            isUnsafeRemotePath(commonDir) || configCandidates.push(path3.join(commonDir, "config"));
          }
        }
      }
    }
    for (let cfgPath of configCandidates) {
      let cfg = readTextSafe2(cfgPath);
      if (!cfg) continue;
      let repo = extractOriginRepoNameFromConfig(cfg);
      if (repo) return repo;
    }
  } catch {
    return null;
  }
  return null;
}
function resolveProjectDisplayName(projectPath) {
  if (!projectPath || isUnsafeRemotePath(projectPath))
    return pathBaseName(projectPath) || projectPath;
  let pluginText = readTextSafe2(path3.join(projectPath, "plugin.json"));
  if (pluginText)
    try {
      let parsed = JSON.parse(pluginText);
      if (typeof parsed.displayName == "string" && parsed.displayName.trim())
        return parsed.displayName.trim();
      if (typeof parsed.name == "string" && parsed.name.trim())
        return parsed.name.trim();
    } catch {
    }
  let pkgText = readTextSafe2(path3.join(projectPath, "package.json"));
  if (pkgText)
    try {
      let parsed = JSON.parse(pkgText);
      if (typeof parsed.displayName == "string" && parsed.displayName.trim())
        return parsed.displayName.trim();
      if (typeof parsed.name == "string" && parsed.name.trim()) {
        let rawName = parsed.name.trim(), unscoped = rawName.startsWith("@") && rawName.includes("/") ? rawName.slice(rawName.indexOf("/") + 1).trim() : rawName;
        if (unscoped && !["root", "app"].includes(unscoped.toLowerCase()))
          return unscoped;
      }
    } catch {
    }
  let pyText = readTextSafe2(path3.join(projectPath, "pyproject.toml"));
  if (pyText) {
    let pyName = extractTomlSectionName(pyText, ["project", "tool.poetry"]);
    if (pyName) return pyName;
  }
  let cargoText = readTextSafe2(path3.join(projectPath, "Cargo.toml"));
  if (cargoText) {
    let cargoName = extractTomlSectionName(cargoText, ["package"]);
    if (cargoName) return cargoName;
  }
  let goModText = readTextSafe2(path3.join(projectPath, "go.mod"));
  if (goModText) {
    let modMatch = goModText.match(/^\s*module\s+(\S+)/m);
    if (modMatch) {
      let seg = modMatch[1].trim().split("/").pop();
      if (seg) return seg;
    }
  }
  let gitName = resolveGitOriginRepoName(projectPath);
  return gitName || pathBaseName(projectPath) || projectPath;
}
function projectDisplayName(projectPath, options) {
  if (!projectPath || projectPath === UNASSIGNED_PROJECT_PATH)
    return UNASSIGNED_PROJECT_PATH;
  if (projectPath === CONVERSATIONS_PROJECT_PATH)
    return CONVERSATIONS_PROJECT_PATH;
  if (options?.isRemote) {
    let cachedName = options.cachedName?.trim();
    return cachedName || pathBaseName(projectPath) || projectPath;
  }
  let now = Date.now(), cached = projectNameCache.get(projectPath);
  if (cached && cached.expiresAt > now)
    return cached.name;
  let name = resolveProjectDisplayName(projectPath);
  return projectNameCache.set(projectPath, {
    name,
    expiresAt: now + PROJECT_NAME_TTL_MS
  }), name;
}
function compareModelUsage(a, b) {
  return b.totalTokens - a.totalTokens || b.steps - a.steps || b.modelDurationMs - a.modelDurationMs || a.model.localeCompare(b.model);
}
function finalizeModelUsageBucket(model, b, chatCount, grandSteps, grandTokens, grandModelMs) {
  let denom = b.inputTokens + b.cacheReadTokens, thinkingShare = b.hasThinkingTelemetry && b.outputTokens > 0 ? Math.max(0, Math.min(1, b.thinkingTokens / b.outputTokens)) : null;
  return {
    model,
    steps: b.steps,
    stepShare: grandSteps > 0 ? b.steps / grandSteps : 0,
    inputTokens: b.inputTokens,
    cacheReadTokens: b.cacheReadTokens,
    outputTokens: b.outputTokens,
    totalTokens: b.totalTokens,
    tokenShare: grandTokens > 0 ? b.totalTokens / grandTokens : 0,
    cacheHitRatio: denom > 0 ? b.cacheReadTokens / denom : 0,
    modelDurationMs: b.modelDurationMs,
    timeShare: grandModelMs > 0 ? b.modelDurationMs / grandModelMs : 0,
    estimatedCostUsd: b.anyPriced ? b.costSum : null,
    chatCount,
    thinkingTokens: b.thinkingTokens,
    responseTokens: b.responseTokens,
    hasThinkingTelemetry: b.hasThinkingTelemetry,
    thinkingShare
  };
}
function aggregateModelUsage(steps, pricingRules, fallbackChatCount = 1) {
  if (steps.length === 0) return [];
  let buckets = /* @__PURE__ */ new Map(), grandSteps = 0, grandTokens = 0, grandModelMs = 0;
  for (let step of steps) {
    let model = (step.model || "").trim() || "unknown", bucket = buckets.get(model) ?? {
      steps: 0,
      inputTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
      totalTokens: 0,
      modelDurationMs: 0,
      chatIds: /* @__PURE__ */ new Set(),
      anyPriced: !1,
      costSum: 0,
      thinkingTokens: 0,
      responseTokens: 0,
      hasThinkingTelemetry: !1
    }, stepTotal = step.inputTokens + step.cacheReadTokens + step.outputTokens;
    bucket.steps += 1, bucket.inputTokens += step.inputTokens, bucket.cacheReadTokens += step.cacheReadTokens, bucket.outputTokens += step.outputTokens, bucket.totalTokens += stepTotal, bucket.modelDurationMs += step.modelDurationMs, step.thinkingTokens !== null && step.thinkingTokens !== void 0 && (bucket.hasThinkingTelemetry = !0, bucket.thinkingTokens += step.thinkingTokens, bucket.responseTokens += step.responseTokens ?? Math.max(0, step.outputTokens - step.thinkingTokens)), step.conversationId && bucket.chatIds.add(step.conversationId);
    let est = estimateStepCost(step, model, pricingRules);
    !est.unpriced && est.totalUsd !== null && (bucket.anyPriced = !0, bucket.costSum += est.totalUsd), buckets.set(model, bucket), grandSteps += 1, grandTokens += stepTotal, grandModelMs += step.modelDurationMs;
  }
  return Array.from(buckets.entries()).map(
    ([model, b]) => finalizeModelUsageBucket(
      model,
      b,
      b.chatIds.size > 0 ? b.chatIds.size : fallbackChatCount,
      grandSteps,
      grandTokens,
      grandModelMs
    )
  ).sort(compareModelUsage);
}
function mergeModelBreakdowns(lists) {
  let buckets = /* @__PURE__ */ new Map(), grandSteps = 0, grandTokens = 0, grandModelMs = 0;
  for (let list of lists)
    for (let item of list) {
      let model = (item.model || "").trim() || "unknown", cur = buckets.get(model) ?? {
        steps: 0,
        inputTokens: 0,
        cacheReadTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        modelDurationMs: 0,
        chatCount: 0,
        anyPriced: !1,
        costSum: 0,
        thinkingTokens: 0,
        responseTokens: 0,
        hasThinkingTelemetry: !1
      };
      cur.steps += item.steps, cur.inputTokens += item.inputTokens, cur.cacheReadTokens += item.cacheReadTokens, cur.outputTokens += item.outputTokens, cur.totalTokens += item.totalTokens, cur.modelDurationMs += item.modelDurationMs, cur.chatCount += item.chatCount, item.estimatedCostUsd !== null && (cur.anyPriced = !0, cur.costSum += item.estimatedCostUsd), (item.hasThinkingTelemetry ?? (item.thinkingTokens !== null && item.thinkingTokens !== void 0)) && (cur.hasThinkingTelemetry = !0, cur.thinkingTokens += item.thinkingTokens ?? 0, cur.responseTokens += item.responseTokens ?? Math.max(0, item.outputTokens - (item.thinkingTokens ?? 0))), buckets.set(model, cur), grandSteps += item.steps, grandTokens += item.totalTokens, grandModelMs += item.modelDurationMs;
    }
  return Array.from(buckets.entries()).map(
    ([model, b]) => finalizeModelUsageBucket(
      model,
      b,
      b.chatCount,
      grandSteps,
      grandTokens,
      grandModelMs
    )
  ).sort(compareModelUsage);
}
function extractModelSwitches(plannerSteps, turns, toolCalls) {
  if (plannerSteps.length < 2) return [];
  let turnMap = /* @__PURE__ */ new Map();
  for (let t of turns)
    turnMap.set(t.turnIndex, t.promptPreview);
  let toolsByPlannerStep = /* @__PURE__ */ new Map();
  for (let tc of toolCalls) {
    let arr = toolsByPlannerStep.get(tc.plannerStepIndex) ?? [];
    arr.push(tc.toolName), toolsByPlannerStep.set(tc.plannerStepIndex, arr);
  }
  let switches = [];
  for (let i = 1; i < plannerSteps.length; i++) {
    let prev = plannerSteps[i - 1], curr = plannerSteps[i], fromModel = (prev.model || "").trim() || "unknown", toModel = (curr.model || "").trim() || "unknown";
    if (fromModel === toModel) continue;
    let prevTools = toolsByPlannerStep.get(prev.stepIndex) ?? [], trigger = "Mid-turn model switch";
    if (prevTools.includes("exit_plan_mode"))
      trigger = "Plan \u2192 Execute handoff (exit_plan_mode)";
    else if (prevTools.includes("enter_plan_mode"))
      trigger = "Entered Plan Mode (enter_plan_mode)";
    else if (prevTools.includes("swarm"))
      trigger = "Swarm orchestration / model switch";
    else if (prevTools.includes("invoke_subagent"))
      trigger = "Orchestrator delegation step";
    else if (curr.turnIndex > prev.turnIndex) {
      let prompt = turnMap.get(curr.turnIndex);
      trigger = prompt ? `New turn: "${prompt.slice(0, 60)}"` : `New turn ${curr.turnIndex + 1}`;
    }
    switches.push({
      stepIndex: curr.stepIndex,
      turnIndex: curr.turnIndex,
      fromModel,
      toModel,
      createdAtMs: curr.createdAtMs,
      isCacheMiss: curr.isCacheMiss,
      inputTokensAfter: curr.inputTokens,
      trigger
    });
  }
  return switches;
}
function buildConversationSummary(row, plannerSteps, toolCalls, turnCount, pricingRules, subagents = []) {
  let cost = aggregateCosts(plannerSteps, pricingRules), modelBreakdown = aggregateModelUsage(plannerSteps, pricingRules, 1), denom = row.inputTokens + row.cacheReadTokens, subagentMs = subagents.reduce((sum, s) => sum + s.activeMs, 0), registry = discoverInstalledPlugins(), resolvedParents = /* @__PURE__ */ new Set();
  for (let tc of toolCalls) {
    let hit = resolveToolPluginOrSkill(tc, registry);
    hit && resolvedParents.add(hit.name);
  }
  let effectivePeak = row.peakLiveContextTokens > 0 ? row.peakLiveContextTokens : row.peakContextTokens, stepHasThinking = plannerSteps.some(
    (s) => s.thinkingTokens !== null && s.thinkingTokens !== void 0
  ), rowHasThinking = row.thinkingTokens !== null && row.thinkingTokens !== void 0, hasThinkingTelemetry = rowHasThinking || stepHasThinking, thinkingTokens = rowHasThinking ? row.thinkingTokens : stepHasThinking ? plannerSteps.reduce((sum, s) => sum + (s.thinkingTokens ?? 0), 0) : 0, responseTokens = rowHasThinking ? row.responseTokens ?? Math.max(0, row.outputTokens - row.thinkingTokens) : stepHasThinking ? plannerSteps.reduce(
    (sum, s) => sum + (s.thinkingTokens !== null && s.thinkingTokens !== void 0 ? s.responseTokens ?? Math.max(0, s.outputTokens - s.thinkingTokens) : 0),
    0
  ) : 0;
  return {
    conversationId: row.conversationId,
    hostId: row.hostId,
    title: row.title,
    titleSource: row.titleSource ?? "prompt",
    firstPromptPreview: row.firstPromptPreview ?? null,
    surface: row.surface,
    projectPath: row.projectPath,
    projectName: projectDisplayName(row.projectPath, {
      isRemote: isRemoteHost(row.hostId),
      cachedName: row.remoteProjectName
    }),
    projectSource: row.projectSource,
    parentConversationId: row.parentConversationId,
    subagentRole: row.subagentRole,
    subagentType: row.subagentType,
    swarmRole: row.swarmRole ?? null,
    swarmTitle: row.swarmTitle ?? null,
    startedAtMs: row.startedAtMs,
    endedAtMs: row.endedAtMs,
    terminationReason: row.terminationReason,
    models: modelBreakdown.length > 0 ? modelBreakdown.map((m) => m.model) : row.models,
    modelBreakdown,
    slashCommands: row.slashCommands,
    turnCount,
    stepCount: plannerSteps.length,
    toolCallCount: toolCalls.length,
    errorCount: row.errorCount,
    skillsUsed: row.skillsUsed,
    topPluginsSkills: Array.from(resolvedParents).slice(0, 6),
    tokens: {
      inputTokens: row.inputTokens,
      cacheReadTokens: row.cacheReadTokens,
      outputTokens: row.outputTokens,
      peakContextTokens: effectivePeak,
      cacheHitRatio: denom > 0 ? row.cacheReadTokens / denom : 0,
      hasTokenTelemetry: row.hasTokenTelemetry,
      estimatedCostUsd: cost.estimatedCostUsd,
      cacheSavingsUsd: cost.cacheSavingsUsd,
      unpricedModels: cost.unpricedModels,
      contextLimitTokens: row.contextLimitTokens,
      peakFillRatio: row.peakFillRatio,
      thinkingTokens,
      responseTokens,
      hasThinkingTelemetry
    },
    time: {
      activeMs: row.activeMs,
      modelMs: row.modelMs,
      toolWallMs: row.toolWallMs,
      toolSumMs: row.toolSumMs,
      parallelismFactor: row.toolWallMs > 0 ? Number((row.toolSumMs / row.toolWallMs).toFixed(2)) : 1,
      subagentMs,
      userIdleMs: row.userIdleMs,
      wallClockMs: row.wallClockMs
    },
    hasLiveHooks: row.hasLiveHooks,
    telemetrySource: row.telemetrySource,
    runStatus: row.runStatus,
    lifecycleStatus: row.lifecycleStatus,
    compactionCount: Math.max(
      row.compactionCount ?? 0,
      countCompactionEvents(plannerSteps)
    )
  };
}
function buildConversationDetail(db, conversationId) {
  let row = db.getConversationRecord(conversationId);
  if (!row) return null;
  let pricingRules = db.getPricingRules(), turns = db.getTurnsForConversation(conversationId), rawSteps = db.getPlannerStepsForConversation(conversationId), toolCalls = db.getToolCallsForConversation(conversationId), allConvs = db.getAllConversationRecords(), childrenByParent = /* @__PURE__ */ new Map();
  for (let c of allConvs)
    if (c.parentConversationId && c.hostId === row.hostId) {
      let list = childrenByParent.get(c.parentConversationId) ?? [];
      list.push(c), childrenByParent.set(c.parentConversationId, list);
    }
  let subagentRows = [], visitedDesc = /* @__PURE__ */ new Set([conversationId]), descQueue = [conversationId];
  for (; descQueue.length > 0 && visitedDesc.size < 256; ) {
    let curId = descQueue.shift();
    for (let childRow of childrenByParent.get(curId) ?? [])
      visitedDesc.has(childRow.conversationId) || (visitedDesc.add(childRow.conversationId), subagentRows.push(childRow), descQueue.push(childRow.conversationId));
  }
  let plannerSteps = rawSteps.map((ps) => {
    let est = estimateStepCost(ps, ps.model, pricingRules);
    return {
      ...ps,
      estimatedCostUsd: est.totalUsd
    };
  }), subagentEffInputs = [], subagentSteps = [], subagents = subagentRows.map((child) => {
    let cSteps = db.getPlannerStepsForConversation(child.conversationId), cTools = db.getToolCallsForConversation(child.conversationId), cTurns = db.getTurnsForConversation(child.conversationId);
    for (let st of cSteps)
      subagentSteps.push({ ...st, conversationId: child.conversationId });
    return subagentEffInputs.push({
      conversationId: child.conversationId,
      title: child.title,
      parentConversationId: child.parentConversationId,
      activeMs: child.activeMs,
      hasTokenTelemetry: child.hasTokenTelemetry,
      plannerSteps: cSteps,
      toolCalls: cTools,
      filesTouched: child.filesTouched
    }), buildConversationSummary(
      child,
      cSteps,
      cTools,
      cTurns.length,
      pricingRules
    );
  }), summary = buildConversationSummary(
    row,
    rawSteps,
    toolCalls,
    turns.length,
    pricingRules,
    subagentRows
  ), subagentModelBreakdown = subagentSteps.length > 0 ? aggregateModelUsage(subagentSteps, pricingRules, subagentRows.length) : [], combinedModelBreakdown = subagentSteps.length > 0 ? aggregateModelUsage(
    [
      ...rawSteps.map((st) => ({
        ...st,
        conversationId: row.conversationId
      })),
      ...subagentSteps
    ],
    pricingRules,
    1 + subagentRows.length
  ) : summary.modelBreakdown, skillToolMetrics = aggregateSkillToolMetrics(
    toolCalls.map((tc) => ({
      ...tc,
      conversationId: row.conversationId,
      conversationTitle: row.title
    })),
    rawSteps,
    pricingRules
  ), chatEff = computeScopeSkillEfficiency(
    [
      {
        conversationId: row.conversationId,
        title: row.title,
        parentConversationId: row.parentConversationId,
        activeMs: row.activeMs,
        hasTokenTelemetry: row.hasTokenTelemetry,
        plannerSteps: rawSteps,
        toolCalls,
        filesTouched: row.filesTouched
      },
      ...subagentEffInputs
    ],
    pricingRules,
    { projectPath: row.projectPath, isRemote: isRemoteHost(row.hostId) }
  ), topForRoot = chatEff.topPluginsByConv.get(row.conversationId);
  topForRoot && topForRoot.length > 0 && (summary.topPluginsSkills = topForRoot);
  for (let sub of subagents) {
    let subTop = chatEff.topPluginsByConv.get(sub.conversationId);
    subTop && subTop.length > 0 && (sub.topPluginsSkills = subTop);
  }
  let liveDiagnostics = chatEff.diagnosticsByConv.get(row.conversationId) ?? row.diagnostics, modelSwitches = extractModelSwitches(plannerSteps, turns, toolCalls), combinedTokens = subagents.length > 0 ? mergeTokenSummaries([summary.tokens, ...subagents.map((s) => s.tokens)]) : void 0, swarmTasks = row.swarmTasks && Object.keys(row.swarmTasks).length > 0 ? row.swarmTasks : void 0;
  return {
    summary,
    turns,
    plannerSteps,
    modelSwitches,
    combinedModelBreakdown,
    subagentModelBreakdown,
    toolCalls,
    skillToolMetrics,
    pluginSkillMetrics: chatEff.pluginSkillMetrics,
    filesTouched: row.filesTouched,
    diagnostics: liveDiagnostics,
    subagents,
    scopeActiveMs: chatEff.scopeActiveMs,
    ...swarmTasks ? { swarmTasks } : {},
    ...combinedTokens ? { combinedTokens } : {}
  };
}
function mergeTokenSummaries(items) {
  let inputTokens = 0, cacheReadTokens = 0, outputTokens = 0, peakContextTokens = 0, peakFillRatio = 0, thinkingTokens = 0, responseTokens = 0, hasThinkingTelemetry = !1, costSum = 0, savingsSum = 0, anyPriced = !1, unpriced = /* @__PURE__ */ new Set(), nonNullLimits = /* @__PURE__ */ new Set();
  for (let item of items) {
    inputTokens += item.inputTokens, cacheReadTokens += item.cacheReadTokens, outputTokens += item.outputTokens, item.peakContextTokens > peakContextTokens && (peakContextTokens = item.peakContextTokens), (item.peakFillRatio ?? 0) > peakFillRatio && (peakFillRatio = item.peakFillRatio ?? 0), item.contextLimitTokens && item.contextLimitTokens > 0 && nonNullLimits.add(item.contextLimitTokens), item.hasThinkingTelemetry && (hasThinkingTelemetry = !0, thinkingTokens += item.thinkingTokens ?? 0, responseTokens += item.responseTokens ?? 0), item.estimatedCostUsd !== null && (anyPriced = !0, costSum += item.estimatedCostUsd), item.cacheSavingsUsd !== null && (savingsSum += item.cacheSavingsUsd);
    for (let m of item.unpricedModels)
      unpriced.add(m);
  }
  let denom = inputTokens + cacheReadTokens, hasTokenTelemetry = items.some((i) => i.hasTokenTelemetry), sharedLimit = nonNullLimits.size === 1 ? Array.from(nonNullLimits)[0] : null;
  return {
    inputTokens,
    cacheReadTokens,
    outputTokens,
    peakContextTokens,
    cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0,
    hasTokenTelemetry,
    estimatedCostUsd: anyPriced ? costSum : null,
    cacheSavingsUsd: anyPriced ? savingsSum : null,
    unpricedModels: Array.from(unpriced).sort(),
    contextLimitTokens: sharedLimit,
    peakFillRatio,
    thinkingTokens,
    responseTokens,
    hasThinkingTelemetry
  };
}
function mergeFileTouches(lists) {
  let map = /* @__PURE__ */ new Map();
  for (let list of lists)
    for (let f of list) {
      let cur = map.get(f.path) ?? {
        path: f.path,
        reads: 0,
        edits: 0,
        creates: 0,
        totalBytesRead: 0,
        directTokens: 0,
        compoundedCacheTokens: 0,
        lastTouchedAtMs: 0
      };
      cur.reads += f.reads, cur.edits += f.edits, cur.creates += f.creates, cur.totalBytesRead += f.totalBytesRead, cur.directTokens += f.directTokens, cur.compoundedCacheTokens += f.compoundedCacheTokens, f.lastTouchedAtMs > cur.lastTouchedAtMs && (cur.lastTouchedAtMs = f.lastTouchedAtMs), map.set(f.path, cur);
    }
  return Array.from(map.values()).sort(
    (a, b) => b.compoundedCacheTokens + b.directTokens - (a.compoundedCacheTokens + a.directTokens)
  );
}
function rowActivityMs(row) {
  return row.endedAtMs > 0 ? row.endedAtMs : row.startedAtMs;
}
var CONTEXT_COMPACTION_TOKENS = 256e3;
function emptyContextHealth() {
  return {
    measuredChatCount: 0,
    avgPeakContextTokens: 0,
    maxPeakContextTokens: 0,
    avgPeakFillRatio: 0,
    under80PctCount: 0,
    under80PctRatio: 0,
    warning80PctChats: 0,
    critical95PctChats: 0,
    compactionEventCount: 0
  };
}
function computeContextHealth(chats, compactionEventCount) {
  let resolvePeak = (c) => c.peakLiveContextTokens && c.peakLiveContextTokens > 0 ? c.peakLiveContextTokens : c.peakContextTokens, measured = chats.filter(
    (c) => c.hasTokenTelemetry && resolvePeak(c) > 0
  );
  if (measured.length === 0)
    return {
      ...emptyContextHealth(),
      compactionEventCount
    };
  let peakSum = 0, ratioSum = 0, maxPeakContextTokens = 0, under80PctCount = 0, warning80PctChats = 0, critical95PctChats = 0;
  for (let chat of measured) {
    let effectivePeak = resolvePeak(chat), limit = chat.contextLimitTokens && chat.contextLimitTokens > 0 ? chat.contextLimitTokens : CONTEXT_COMPACTION_TOKENS, ratio = chat.peakFillRatio && chat.peakFillRatio > 0 ? chat.peakFillRatio : effectivePeak / limit;
    peakSum += effectivePeak, ratioSum += ratio, effectivePeak > maxPeakContextTokens && (maxPeakContextTokens = effectivePeak), ratio < 0.8 ? under80PctCount += 1 : (warning80PctChats += 1, ratio >= 0.95 && (critical95PctChats += 1));
  }
  return {
    measuredChatCount: measured.length,
    avgPeakContextTokens: Math.round(peakSum / measured.length),
    maxPeakContextTokens,
    avgPeakFillRatio: ratioSum / measured.length,
    under80PctCount,
    under80PctRatio: under80PctCount / measured.length,
    warning80PctChats,
    critical95PctChats,
    compactionEventCount
  };
}
function countCompactionEvents(steps) {
  let count = 0;
  for (let ps of steps)
    ps.isCompaction === !0 && (count += 1);
  return count;
}
function computeProjectActiveMs(steps, tools, fallbackTopActiveMsList) {
  let activeIntervals = [], unplacedModelMs = 0;
  for (let ps of steps)
    if (ps.createdAtMs > 0 && ps.modelDurationMs > 0) {
      let end = ps.completedAtMs && ps.completedAtMs >= ps.createdAtMs ? ps.completedAtMs : ps.createdAtMs + ps.modelDurationMs;
      activeIntervals.push({ start: ps.createdAtMs, end });
    } else ps.modelDurationMs > 0 && (unplacedModelMs += ps.modelDurationMs);
  for (let tc of tools)
    if (!isIdleWaitTool(tc.toolName) && tc.startedAtMs !== null && tc.startedAtMs > 0) {
      let end = Math.max(
        tc.startedAtMs,
        tc.completedAtMs ?? tc.startedAtMs + tc.durationMs
      );
      activeIntervals.push({ start: tc.startedAtMs, end });
    }
  let combined = mergeIntervalsWallMs(activeIntervals) + unplacedModelMs, fallbackTopActiveMs = fallbackTopActiveMsList.reduce((s, v) => s + v, 0);
  return combined > 0 ? combined : fallbackTopActiveMs;
}
function matchesTimeRange(row, sinceMs) {
  return sinceMs === null ? !0 : rowActivityMs(row) >= sinceMs;
}
function matchesPriorTimeRange(row, priorSinceMs, priorUntilMs) {
  let ts = rowActivityMs(row);
  return ts >= priorSinceMs && ts < priorUntilMs;
}
function pctDelta(curr, prev) {
  return !Number.isFinite(curr) || !Number.isFinite(prev) || prev <= 0 ? null : (curr - prev) / prev;
}
function computePriorProjectMetrics(db, projectRows, pricingRules) {
  let rowIds = new Set(projectRows.map((r) => r.conversationId)), topLevel = projectRows.filter(
    (r) => !r.parentConversationId || !rowIds.has(r.parentConversationId)
  ), subagents = projectRows.filter(
    (r) => !!(r.parentConversationId && rowIds.has(r.parentConversationId))
  ), topTimeSource = topLevel.length > 0 ? topLevel : projectRows, allSteps = [], allTools = [], inputTokens = 0, cacheReadTokens = 0, outputTokens = 0, hasTokenTelemetry = !1;
  for (let r of projectRows) {
    let steps = db.getPlannerStepsForConversation(r.conversationId), tools = db.getToolCallsForConversation(r.conversationId);
    allSteps.push(...steps), allTools.push(...tools), inputTokens += r.inputTokens, cacheReadTokens += r.cacheReadTokens, outputTokens += r.outputTokens, r.hasTokenTelemetry && (hasTokenTelemetry = !0);
  }
  let activeMs = computeProjectActiveMs(
    allSteps,
    allTools,
    topTimeSource.map((r) => r.activeMs)
  ), cost = aggregateCosts(allSteps, pricingRules);
  return {
    chatCount: topLevel.length,
    subagentCount: subagents.length,
    inputTokens,
    cacheReadTokens,
    outputTokens,
    hasTokenTelemetry,
    activeMs,
    estimatedCostUsd: cost.estimatedCostUsd,
    unpricedModels: cost.unpricedModels,
    compactionEventCount: countCompactionEvents(allSteps)
  };
}
function buildPeriodComparison(bounds, current, priorRowsByProject, db, pricingRules) {
  let priorBounds = computePriorTimeRangeBounds(bounds);
  if (!priorBounds) return null;
  let allPriorRows = [];
  for (let rows of priorRowsByProject.values())
    allPriorRows.push(...rows);
  if (allPriorRows.length === 0)
    return {
      label: priorBounds.label,
      priorSinceMs: priorBounds.priorSinceMs,
      priorUntilMs: priorBounds.priorUntilMs,
      hasPriorActivity: !1,
      priorChatCount: 0,
      priorSubagentCount: 0,
      priorTotalTokens: 0,
      priorFreshOutputTokens: 0,
      priorCacheHitRatio: 0,
      priorActiveMs: 0,
      priorEstimatedCostUsd: null,
      priorAvgPeakContextTokens: 0,
      priorMeasuredChatCount: 0,
      chatsDeltaPct: null,
      tokensDeltaPct: null,
      freshOutputDeltaPct: null,
      cacheHitDeltaPp: null,
      activeMsDeltaPct: null,
      costDeltaPct: null,
      avgPeakContextDeltaPct: null
    };
  let priorChatCount = 0, priorSubagentCount = 0, priorInputTokens = 0, priorCacheReadTokens = 0, priorOutputTokens = 0, priorHasTokenTelemetry = !1, priorActiveMs = 0, priorCostSum = 0, priorAnyPriced = !1, priorUnpricedSet = /* @__PURE__ */ new Set(), priorCompactionEvents = 0;
  for (let rows of priorRowsByProject.values()) {
    if (rows.length === 0) continue;
    let pm = computePriorProjectMetrics(db, rows, pricingRules);
    priorChatCount += pm.chatCount, priorSubagentCount += pm.subagentCount, priorInputTokens += pm.inputTokens, priorCacheReadTokens += pm.cacheReadTokens, priorOutputTokens += pm.outputTokens, pm.hasTokenTelemetry && (priorHasTokenTelemetry = !0), priorActiveMs += pm.activeMs, pm.estimatedCostUsd !== null && (priorAnyPriced = !0, priorCostSum += pm.estimatedCostUsd);
    for (let m of pm.unpricedModels)
      priorUnpricedSet.add(m);
    priorCompactionEvents += pm.compactionEventCount;
  }
  let priorTotalTokens = priorInputTokens + priorCacheReadTokens + priorOutputTokens, priorFreshOutputTokens = priorInputTokens + priorOutputTokens, priorDenom = priorInputTokens + priorCacheReadTokens, priorCacheHitRatio = priorDenom > 0 ? priorCacheReadTokens / priorDenom : 0, priorEstimatedCostUsd = priorAnyPriced ? priorCostSum : null, priorUnpricedModels = Array.from(priorUnpricedSet).sort(), priorContextHealth = computeContextHealth(
    allPriorRows,
    priorCompactionEvents
  ), chatsDeltaPct = pctDelta(current.chatCount, priorChatCount), tokensDeltaPct = (current.hasTokenTelemetry || current.chatCount === 0) && priorHasTokenTelemetry ? pctDelta(current.totalTokens, priorTotalTokens) : null, freshOutputDeltaPct = (current.hasTokenTelemetry || current.chatCount === 0) && priorHasTokenTelemetry ? pctDelta(current.freshOutputTokens, priorFreshOutputTokens) : null, cacheHitDeltaPp = current.hasTokenTelemetry && priorHasTokenTelemetry ? Math.round((current.cacheHitRatio - priorCacheHitRatio) * 100) : null, activeMsDeltaPct = pctDelta(current.activeMs, priorActiveMs), costDeltaPct = current.estimatedCostUsd !== null && priorEstimatedCostUsd !== null && current.unpricedModels.length === 0 && priorUnpricedModels.length === 0 ? pctDelta(current.estimatedCostUsd, priorEstimatedCostUsd) : null, avgPeakContextDeltaPct = current.contextHealth.measuredChatCount > 0 && priorContextHealth.measuredChatCount > 0 ? pctDelta(
    current.contextHealth.avgPeakContextTokens,
    priorContextHealth.avgPeakContextTokens
  ) : null;
  return {
    label: priorBounds.label,
    priorSinceMs: priorBounds.priorSinceMs,
    priorUntilMs: priorBounds.priorUntilMs,
    hasPriorActivity: !0,
    priorChatCount,
    priorSubagentCount,
    priorTotalTokens,
    priorFreshOutputTokens,
    priorCacheHitRatio,
    priorActiveMs,
    priorEstimatedCostUsd,
    priorAvgPeakContextTokens: priorContextHealth.avgPeakContextTokens,
    priorMeasuredChatCount: priorContextHealth.measuredChatCount,
    chatsDeltaPct,
    tokensDeltaPct,
    freshOutputDeltaPct,
    cacheHitDeltaPp,
    activeMsDeltaPct,
    costDeltaPct,
    avgPeakContextDeltaPct
  };
}
function emptyTokenSummary() {
  return {
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    peakContextTokens: 0,
    cacheHitRatio: 0,
    hasTokenTelemetry: !1,
    estimatedCostUsd: 0,
    cacheSavingsUsd: 0,
    unpricedModels: [],
    contextLimitTokens: null,
    peakFillRatio: 0,
    thinkingTokens: 0,
    responseTokens: 0,
    hasThinkingTelemetry: !1
  };
}
function emptyTimeSummary() {
  return {
    activeMs: 0,
    modelMs: 0,
    toolWallMs: 0,
    toolSumMs: 0,
    parallelismFactor: 1,
    subagentMs: 0,
    userIdleMs: 0,
    wallClockMs: 0
  };
}
function isLocalProjectPathMissing(projectPath, hostId) {
  if (isRemoteHost(hostId) || isVirtualProjectPath(projectPath) || isUnsafeRemotePath(projectPath))
    return !1;
  try {
    if (fs4.existsSync(projectPath))
      return !1;
    let parentDir = path3.dirname(projectPath);
    if (parentDir && parentDir !== projectPath && fs4.existsSync(parentDir))
      return !0;
    let home = os2.homedir();
    if (home && fs4.existsSync(home)) {
      let normTarget = path3.resolve(projectPath), normHome = path3.resolve(home), prefix = normHome.endsWith(path3.sep) ? normHome : `${normHome}${path3.sep}`;
      if (normTarget.startsWith(prefix))
        return !0;
    }
    return !1;
  } catch {
    return !1;
  }
}
function deriveProjectLifecycleStatus(projectPath, _hostId, rootChats, isPathMissing) {
  return isVirtualProjectPath(projectPath) ? "active" : isPathMissing ? "deleted" : rootChats.length === 0 ? "active" : rootChats.every((c) => c.lifecycleStatus === "deleted") ? "deleted" : rootChats.every(
    (c) => c.lifecycleStatus === "archived" || c.lifecycleStatus === "deleted"
  ) ? "archived" : "active";
}
function buildProjectDetail(db, projectPath, options, internalOpts) {
  let bounds = resolveTimeRangeBounds(options), matchingProjectRows = (internalOpts?.allRows ?? db.getAllConversationRecords()).filter((r) => r.projectPath === projectPath);
  if (matchingProjectRows.length === 0) return null;
  let requestedHostId = options?.hostId && options.hostId !== "all" ? options.hostId : null, effectiveHostId;
  if (requestedHostId) {
    if (matchingProjectRows = matchingProjectRows.filter(
      (r) => r.hostId === requestedHostId
    ), matchingProjectRows.length === 0) return null;
    effectiveHostId = requestedHostId;
  } else {
    let distinctHosts = Array.from(
      new Set(matchingProjectRows.map((r) => r.hostId))
    );
    if (distinctHosts.length === 1)
      effectiveHostId = distinctHosts[0];
    else if (distinctHosts.includes(LOCAL_HOST_ID))
      effectiveHostId = LOCAL_HOST_ID, matchingProjectRows = matchingProjectRows.filter(
        (r) => r.hostId === LOCAL_HOST_ID
      );
    else {
      let latestHost = distinctHosts[0], latestTs = -1;
      for (let r of matchingProjectRows) {
        let ts = rowActivityMs(r);
        ts > latestTs && (latestTs = ts, latestHost = r.hostId);
      }
      effectiveHostId = latestHost, matchingProjectRows = matchingProjectRows.filter(
        (r) => r.hostId === latestHost
      );
    }
  }
  let allProjectRows = matchingProjectRows, cachedRemoteName = allProjectRows.find((r) => r.remoteProjectName)?.remoteProjectName ?? null, resolvedProjectName = projectDisplayName(projectPath, {
    isRemote: isRemoteHost(effectiveHostId),
    cachedName: cachedRemoteName
  }), projectRows = allProjectRows.filter(
    (r) => matchesTimeRange(r, bounds.sinceMs)
  ), pricingRules = db.getPricingRules(), includePeriodComparison = internalOpts?.includePeriodComparison !== !1, computeProjectPeriodComparison = (current) => {
    if (!includePeriodComparison) return null;
    let priorBounds = computePriorTimeRangeBounds(bounds);
    if (!priorBounds) return null;
    let priorRows = allProjectRows.filter(
      (r) => matchesPriorTimeRange(r, priorBounds.priorSinceMs, priorBounds.priorUntilMs)
    ), priorMap = /* @__PURE__ */ new Map();
    return priorRows.length > 0 && priorMap.set(makeProjectKey(projectPath, effectiveHostId), priorRows), buildPeriodComparison(bounds, current, priorMap, db, pricingRules);
  };
  if (projectRows.length === 0) {
    let emptyCtxHealth = emptyContextHealth(), emptyTokens = emptyTokenSummary();
    return {
      summary: {
        projectPath,
        hostId: effectiveHostId,
        projectName: resolvedProjectName,
        chatCount: 0,
        subagentCount: 0,
        swarmCount: 0,
        firstActivityMs: 0,
        lastActivityMs: 0,
        models: [],
        modelBreakdown: [],
        topSkills: [],
        topPluginsSkills: [],
        topTools: [],
        mcpServers: [],
        slashCommands: [],
        tokens: emptyTokens,
        time: emptyTimeSummary(),
        contextHealth: emptyCtxHealth,
        errorCount: 0
      },
      chats: [],
      skillToolMetrics: [],
      pluginSkillMetrics: [],
      filesTouched: [],
      diagnostics: [],
      timeRange: {
        preset: bounds.preset,
        sinceMs: bounds.sinceMs,
        untilMs: bounds.untilMs,
        firstActivityMs: 0,
        lastActivityMs: 0
      },
      periodComparison: computeProjectPeriodComparison({
        chatCount: 0,
        totalTokens: 0,
        freshOutputTokens: 0,
        cacheHitRatio: 0,
        hasTokenTelemetry: !1,
        activeMs: 0,
        estimatedCostUsd: emptyTokens.estimatedCostUsd,
        unpricedModels: emptyTokens.unpricedModels,
        contextHealth: emptyCtxHealth
      })
    };
  }
  let rowIds = new Set(projectRows.map((r) => r.conversationId)), summaries = [], effInputs = [], allSteps = [], allTools = [];
  for (let r of projectRows) {
    let steps = db.getPlannerStepsForConversation(r.conversationId), tools = db.getToolCallsForConversation(r.conversationId), turns = db.getTurnsForConversation(r.conversationId), children = projectRows.filter(
      (c) => c.parentConversationId === r.conversationId
    );
    summaries.push(
      buildConversationSummary(r, steps, tools, turns.length, pricingRules, children)
    ), effInputs.push({
      conversationId: r.conversationId,
      title: r.title,
      parentConversationId: r.parentConversationId,
      activeMs: r.activeMs,
      hasTokenTelemetry: r.hasTokenTelemetry,
      plannerSteps: steps,
      toolCalls: tools,
      filesTouched: r.filesTouched
    });
    for (let st of steps)
      allSteps.push({ ...st, conversationId: r.conversationId });
    for (let tc of tools)
      allTools.push({
        ...tc,
        conversationId: r.conversationId,
        conversationTitle: r.title
      });
  }
  let topLevel = summaries.filter(
    (s) => !s.parentConversationId || !rowIds.has(s.parentConversationId)
  ), subagents = summaries.filter(
    (s) => s.parentConversationId && rowIds.has(s.parentConversationId)
  ), topTimeSource = topLevel.length > 0 ? topLevel : summaries, activeMs = computeProjectActiveMs(
    allSteps,
    allTools,
    topTimeSource.map((c) => c.time.activeMs)
  ), skillToolMetrics = aggregateSkillToolMetrics(
    allTools,
    allSteps,
    pricingRules
  ), projEff = computeScopeSkillEfficiency(effInputs, pricingRules, {
    scopeActiveMsOverride: activeMs,
    projectPath,
    isRemote: isRemoteHost(effectiveHostId)
  }), pluginSkillMetrics = projEff.pluginSkillMetrics;
  for (let s of summaries) {
    let convParents = projEff.topPluginsByConv.get(s.conversationId);
    convParents && (s.topPluginsSkills = convParents);
  }
  let topSkills = skillToolMetrics.filter((m) => m.category === "Skill").map((m) => m.name).slice(0, 6), topPluginsSkills = pluginSkillMetrics.slice(0, 6).map((m) => m.name), topTools = skillToolMetrics.filter((m) => m.category === "Tool").map((m) => m.name).slice(0, 6), mcpServers = Array.from(
    new Set(
      skillToolMetrics.filter((m) => m.category === "MCP" && m.pluginOrServer).map((m) => m.pluginOrServer)
    )
  ).sort(), modelBreakdown = aggregateModelUsage(allSteps, pricingRules, projectRows.length), fallbackSortedModels = Array.from(
    new Set(projectRows.flatMap((r) => r.models))
  ).sort(), models = modelBreakdown.length > 0 ? modelBreakdown.map((m) => m.model) : fallbackSortedModels, slashCommands = Array.from(
    new Set(projectRows.flatMap((r) => r.slashCommands))
  ).sort(), positiveStarts = projectRows.map((r) => r.startedAtMs > 0 ? r.startedAtMs : r.endedAtMs).filter((x) => x > 0), firstActivityMs = positiveStarts.length > 0 ? Math.min(...positiveStarts) : 0, lastActivityMs = Math.max(
    ...projectRows.map((r) => rowActivityMs(r)),
    0
  ), modelMs = summaries.reduce((s, c) => s + c.time.modelMs, 0), toolWallMs = summaries.reduce((s, c) => s + c.time.toolWallMs, 0), toolSumMs = summaries.reduce((s, c) => s + c.time.toolSumMs, 0), subagentMs = subagents.reduce((s, c) => s + c.time.activeMs, 0), userIdleMs = topTimeSource.reduce((s, c) => s + c.time.userIdleMs, 0), wallClockMs = lastActivityMs > firstActivityMs ? lastActivityMs - firstActivityMs : activeMs, time = {
    activeMs,
    modelMs,
    toolWallMs,
    toolSumMs,
    parallelismFactor: toolWallMs > 0 ? Number((toolSumMs / toolWallMs).toFixed(2)) : 1,
    subagentMs,
    userIdleMs,
    wallClockMs
  }, tokens = mergeTokenSummaries(summaries.map((s) => s.tokens)), errorCount = summaries.reduce((s, c) => s + c.errorCount, 0), compactionEventCount = countCompactionEvents(allSteps), contextHealth = computeContextHealth(
    summaries.map((s) => s.tokens),
    compactionEventCount
  ), diagnostics = projectRows.flatMap((r) => (projEff.diagnosticsByConv.get(r.conversationId) ?? r.diagnostics).map((d) => ({
    ...d,
    citation: `${r.title.slice(0, 32)} \xB7 ${d.citation}`
  }))).sort((a, b) => (b.impactTokens ?? 0) - (a.impactTokens ?? 0)).slice(0, 12), swarmCount = projectRows.filter(
    (r) => r.swarmRole === "coordinator"
  ).length, isPathMissing = isLocalProjectPathMissing(projectPath, effectiveHostId), lifecycleSource = topLevel.length > 0 ? topLevel : summaries, lifecycleStatus = deriveProjectLifecycleStatus(
    projectPath,
    effectiveHostId,
    lifecycleSource,
    isPathMissing
  ), summary = {
    projectPath,
    hostId: effectiveHostId,
    projectName: resolvedProjectName,
    chatCount: topLevel.length,
    subagentCount: subagents.length,
    swarmCount,
    firstActivityMs,
    lastActivityMs,
    models,
    modelBreakdown,
    topSkills,
    topPluginsSkills,
    topTools,
    mcpServers,
    slashCommands,
    tokens,
    time,
    contextHealth,
    errorCount,
    lifecycleStatus,
    isPathMissing
  }, periodComparison = computeProjectPeriodComparison({
    chatCount: topLevel.length,
    totalTokens: tokens.inputTokens + tokens.cacheReadTokens + tokens.outputTokens,
    freshOutputTokens: tokens.inputTokens + tokens.outputTokens,
    cacheHitRatio: tokens.cacheHitRatio,
    hasTokenTelemetry: tokens.hasTokenTelemetry,
    activeMs,
    estimatedCostUsd: tokens.estimatedCostUsd,
    unpricedModels: tokens.unpricedModels,
    contextHealth
  });
  return {
    summary,
    chats: summaries.sort((a, b) => b.endedAtMs - a.endedAtMs),
    skillToolMetrics,
    pluginSkillMetrics,
    filesTouched: mergeFileTouches(projectRows.map((r) => r.filesTouched)),
    diagnostics,
    timeRange: {
      preset: bounds.preset,
      sinceMs: bounds.sinceMs,
      untilMs: bounds.untilMs,
      firstActivityMs,
      lastActivityMs
    },
    periodComparison
  };
}
function buildDashboardData(db, options) {
  let bounds = resolveTimeRangeBounds(options), hostFilter = options?.hostId && options.hostId !== "all" ? options.hostId : "all", allDbRows = db.getAllConversationRecords(), remoteHosts = db.getRemoteHosts(), allTimeFiltered = allDbRows.filter(
    (r) => matchesTimeRange(r, bounds.sinceMs)
  ), allTimeIdsByHost = /* @__PURE__ */ new Map();
  for (let r of allTimeFiltered) {
    let set = allTimeIdsByHost.get(r.hostId);
    set || (set = /* @__PURE__ */ new Set(), allTimeIdsByHost.set(r.hostId, set)), set.add(r.conversationId);
  }
  let topLevelCountByHost = /* @__PURE__ */ new Map();
  for (let r of allTimeFiltered) {
    let hostIds = allTimeIdsByHost.get(r.hostId);
    r.parentConversationId && hostIds?.has(r.parentConversationId) || topLevelCountByHost.set(r.hostId, (topLevelCountByHost.get(r.hostId) ?? 0) + 1);
  }
  let availableHosts = [];
  if (remoteHosts.length > 0) {
    let totalChatsAllHosts = 0;
    for (let c of topLevelCountByHost.values()) totalChatsAllHosts += c;
    availableHosts.push({
      hostId: "all",
      label: "All Hosts",
      chatCount: totalChatsAllHosts
    }), availableHosts.push({
      hostId: LOCAL_HOST_ID,
      label: "Local",
      chatCount: topLevelCountByHost.get(LOCAL_HOST_ID) ?? 0
    });
    for (let rh of remoteHosts)
      availableHosts.push({
        hostId: rh.hostId,
        label: formatHostLabel(rh.hostId, rh.displayName),
        chatCount: topLevelCountByHost.get(rh.hostId) ?? 0,
        lastSyncedAtMs: rh.lastSyncedAtMs,
        lastError: rh.lastError
      });
  } else
    availableHosts.push({
      hostId: LOCAL_HOST_ID,
      label: "Local",
      chatCount: topLevelCountByHost.get(LOCAL_HOST_ID) ?? 0
    });
  let scopedDbRows = hostFilter === "all" ? allDbRows : allDbRows.filter((r) => r.hostId === hostFilter), allRows = scopedDbRows.filter((r) => matchesTimeRange(r, bounds.sinceMs)), pricingRules = db.getPricingRules(), byProject = /* @__PURE__ */ new Map();
  for (let r of allRows) {
    let key = makeProjectKey(r.projectPath, r.hostId);
    byProject.has(key) || byProject.set(key, { projectPath: r.projectPath, hostId: r.hostId });
  }
  let projectDetails = [];
  for (let group of byProject.values()) {
    let detail = buildProjectDetail(
      db,
      group.projectPath,
      { ...bounds, hostId: group.hostId },
      {
        includePeriodComparison: !1,
        allRows: scopedDbRows
      }
    );
    detail && detail.chats.length > 0 && projectDetails.push(detail);
  }
  let projects = projectDetails.map((d) => d.summary).sort((a, b) => b.lastActivityMs - a.lastActivityMs), positiveFirsts = projects.map((p) => p.firstActivityMs).filter((x) => x > 0), firstActivityMs = positiveFirsts.length > 0 ? Math.min(...positiveFirsts) : 0, lastActivityMs = projects.reduce(
    (max, p) => p.lastActivityMs > max ? p.lastActivityMs : max,
    0
  ), totalsTokens = projects.length > 0 ? mergeTokenSummaries(projects.map((p) => p.tokens)) : emptyTokenSummary(), totalsModelBreakdown = mergeModelBreakdowns(
    projects.map((p) => p.modelBreakdown)
  ), totalActiveMs = projects.reduce((s, p) => s + p.time.activeMs, 0), totalChatCount = projects.reduce((s, p) => s + p.chatCount, 0), totalSubagentCount = projects.reduce((s, p) => s + p.subagentCount, 0), totalSwarmCount = projects.reduce((s, p) => s + (p.swarmCount ?? 0), 0), totalCompactionEvents = projects.reduce(
    (sum, p) => sum + p.contextHealth.compactionEventCount,
    0
  ), totalsContextHealth = computeContextHealth(
    projectDetails.flatMap((d) => d.chats.map((c) => c.tokens)),
    totalCompactionEvents
  ), priorBounds = computePriorTimeRangeBounds(bounds), periodComparison = null;
  if (priorBounds) {
    let priorRowsByProject = /* @__PURE__ */ new Map();
    for (let r of scopedDbRows)
      if (matchesPriorTimeRange(
        r,
        priorBounds.priorSinceMs,
        priorBounds.priorUntilMs
      )) {
        let key = makeProjectKey(r.projectPath, r.hostId), arr = priorRowsByProject.get(key) ?? [];
        arr.push(r), priorRowsByProject.set(key, arr);
      }
    periodComparison = buildPeriodComparison(
      bounds,
      {
        chatCount: totalChatCount,
        totalTokens: totalsTokens.inputTokens + totalsTokens.cacheReadTokens + totalsTokens.outputTokens,
        freshOutputTokens: totalsTokens.inputTokens + totalsTokens.outputTokens,
        cacheHitRatio: totalsTokens.cacheHitRatio,
        hasTokenTelemetry: totalsTokens.hasTokenTelemetry,
        activeMs: totalActiveMs,
        estimatedCostUsd: totalsTokens.estimatedCostUsd,
        unpricedModels: totalsTokens.unpricedModels,
        contextHealth: totalsContextHealth
      },
      priorRowsByProject,
      db,
      pricingRules
    );
  }
  let pluginSkillMetrics = mergePluginSkillMetrics(
    projectDetails.map((d) => ({
      projectPath: makeProjectKey(d.summary.projectPath, d.summary.hostId),
      metrics: d.pluginSkillMetrics
    })),
    {
      activeMs: totalActiveMs,
      estimatedCostUsd: totalsTokens.estimatedCostUsd,
      contextTokens: totalsTokens.inputTokens + totalsTokens.cacheReadTokens
    }
  ), recentChats = allRows.slice(0, 25).map((r) => {
    let steps = db.getPlannerStepsForConversation(r.conversationId), tools = db.getToolCallsForConversation(r.conversationId), turns = db.getTurnsForConversation(r.conversationId), children = allRows.filter(
      (c) => c.parentConversationId === r.conversationId && c.hostId === r.hostId
    );
    return buildConversationSummary(
      r,
      steps,
      tools,
      turns.length,
      pricingRules,
      children
    );
  }), totalToolWall = projects.reduce((s, p) => s + p.time.toolWallMs, 0), totalToolSum = projects.reduce((s, p) => s + p.time.toolSumMs, 0), { signals: modelSignals, latestGlobalActivityMs } = db.getModelAvailabilitySignals(hostFilter), allRowIds = new Set(allRows.map((r) => r.conversationId)), stepActivity = db.getStepTokenActivity(bounds.sinceMs, hostFilter), includeHostBreakdown = hostFilter === "all" && remoteHosts.length > 0, activitySeries = buildActivitySeries(
    stepActivity,
    allRows.map((r) => ({
      conversationId: r.conversationId,
      hostId: r.hostId,
      title: r.title,
      startedAtMs: r.startedAtMs,
      endedAtMs: r.endedAtMs,
      activeMs: r.activeMs,
      hasTokenTelemetry: r.hasTokenTelemetry,
      inputTokens: r.inputTokens,
      cacheReadTokens: r.cacheReadTokens,
      outputTokens: r.outputTokens,
      isSubagent: !!(r.parentConversationId && allRowIds.has(r.parentConversationId))
    })),
    bounds,
    includeHostBreakdown ? {
      includeHostBreakdown: !0,
      knownHosts: availableHosts.filter((h) => h.hostId !== "all").map((h) => ({ hostId: h.hostId, label: h.label }))
    } : void 0
  );
  return {
    generatedAtMs: Date.now(),
    timeRange: {
      preset: bounds.preset,
      sinceMs: bounds.sinceMs,
      untilMs: bounds.untilMs,
      firstActivityMs,
      lastActivityMs
    },
    periodComparison,
    activitySeries,
    totals: {
      projectCount: projects.filter((p) => !isVirtualProjectPath(p.projectPath)).length,
      chatCount: totalChatCount,
      subagentCount: totalSubagentCount,
      swarmCount: totalSwarmCount,
      tokens: totalsTokens,
      time: {
        activeMs: totalActiveMs,
        modelMs: projects.reduce((s, p) => s + p.time.modelMs, 0),
        toolWallMs: totalToolWall,
        toolSumMs: totalToolSum,
        parallelismFactor: totalToolWall > 0 ? Number((totalToolSum / totalToolWall).toFixed(2)) : 1,
        subagentMs: projects.reduce((s, p) => s + p.time.subagentMs, 0),
        userIdleMs: projects.reduce((s, p) => s + p.time.userIdleMs, 0),
        wallClockMs: projects.reduce((s, p) => s + p.time.wallClockMs, 0)
      },
      contextHealth: totalsContextHealth,
      errorCount: projects.reduce((s, p) => s + p.errorCount, 0),
      modelBreakdown: totalsModelBreakdown
    },
    projects,
    pluginSkillMetrics,
    recentChats,
    pricingRules,
    billingPlan: db.getBillingPlan(),
    unpricedModels: totalsTokens.unpricedModels,
    modelSignals,
    latestGlobalActivityMs,
    hostFilter,
    remoteHosts,
    availableHosts
  };
}

// src/server/conversationTitles.ts
var DEFAULT_TIMEOUT_MS = 2500, CREATE_TIMEOUT_MS = 1e4, DEFAULT_MAX_PAGES = 10, DEFAULT_PAGE_SIZE = 100;
function canUseConversationService(options = {}) {
  let lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim();
  return !!((options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim() && isLoopbackAddress(lsAddress));
}
function isLoopbackAddress(rawAddress) {
  if (typeof rawAddress != "string") return null;
  let trimmed = rawAddress.trim();
  if (!trimmed) return null;
  let rest = trimmed;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    if (!/^http:\/\//i.test(trimmed)) return null;
    rest = trimmed.slice(7);
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^localhost:/i.test(trimmed))
    return null;
  if (!rest || /[@?#]/.test(rest) || (rest = rest.replace(/\/+$/, ""), !rest || rest.includes("/"))) return null;
  let host, portStr, bracketMatch = /^\[([^\]]+)\]:(\d+)$/.exec(rest);
  if (bracketMatch)
    host = bracketMatch[1].toLowerCase(), portStr = bracketMatch[2];
  else {
    let colonIdx = rest.lastIndexOf(":");
    if (colonIdx <= 0 || (host = rest.slice(0, colonIdx).toLowerCase(), portStr = rest.slice(colonIdx + 1), host.includes(":"))) return null;
  }
  if (host !== "127.0.0.1" && host !== "localhost" && host !== "::1" || !/^\d+$/.test(portStr)) return null;
  let port = Number(portStr);
  return !Number.isInteger(port) || port < 1 || port > 65535 ? null : `http://${host === "::1" ? "[::1]" : host}:${port}`;
}
async function fetchSidebarConversationTitles(options = {}) {
  let result = /* @__PURE__ */ new Map(), lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim(), csrfToken = (options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim();
  if (!lsAddress || !csrfToken)
    return result;
  let baseUrl = isLoopbackAddress(lsAddress);
  if (!baseUrl)
    return result;
  let fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn != "function")
    return result;
  let timeoutMs = typeof options.timeoutMs == "number" && options.timeoutMs > 0 ? options.timeoutMs : DEFAULT_TIMEOUT_MS, maxPages = typeof options.maxPages == "number" && options.maxPages > 0 ? Math.floor(options.maxPages) : DEFAULT_MAX_PAGES, pageSize = typeof options.pageSize == "number" && options.pageSize > 0 ? Math.min(100, Math.floor(options.pageSize)) : DEFAULT_PAGE_SIZE, endpoint = `${baseUrl}/product.v1.ConversationService/ListConversations`, seenTokens = /* @__PURE__ */ new Set(), pageToken = "";
  for (let page = 0; page < maxPages; page++) {
    let controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
    typeof timer.unref == "function" && timer.unref();
    try {
      let bodyPayload = {
        pageSize,
        includeArchived: !0
      };
      pageToken && (bodyPayload.pageToken = pageToken);
      let res = await fetchFn(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal
      });
      if (!res.ok)
        break;
      let data = await res.json(), list = Array.isArray(data?.conversations) ? data.conversations : [];
      for (let item of list) {
        if (!item || typeof item != "object") continue;
        let conv = item, id = typeof conv.id == "string" ? conv.id.trim() : "";
        if (!id) continue;
        let customTitle = typeof conv.annotations?.title == "string" ? conv.annotations.title.trim() : "", summaryTitle = typeof conv.state?.summary == "string" ? conv.state.summary.trim() : "", rawProjectId = typeof conv.metadata?.projectId == "string" ? conv.metadata.projectId.trim() : "", isArchived = conv.annotations?.archived === !0, rawTitle = customTitle || summaryTitle, cleanTitle = rawTitle ? sanitizePreviewText(rawTitle, 120) : "";
        if (!cleanTitle && !rawProjectId && !isArchived) continue;
        let entry = {
          title: cleanTitle,
          isCustomTitle: !!(customTitle && cleanTitle),
          archived: isArchived
        };
        rawProjectId && (entry.projectId = rawProjectId), result.set(id, entry);
      }
      let nextToken = typeof data?.nextPageToken == "string" ? data.nextPageToken.trim() : "";
      if (!nextToken || seenTokens.has(nextToken))
        break;
      seenTokens.add(nextToken), pageToken = nextToken;
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  return result;
}
async function fetchConversationProjectMeta(conversationId, options = {}) {
  let trimmedId = typeof conversationId == "string" ? conversationId.trim() : "";
  if (!trimmedId) return null;
  let lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim(), csrfToken = (options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim();
  if (!lsAddress || !csrfToken) return null;
  let baseUrl = isLoopbackAddress(lsAddress);
  if (!baseUrl) return null;
  let fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn != "function") return null;
  let timeoutMs = typeof options.timeoutMs == "number" && options.timeoutMs > 0 ? options.timeoutMs : DEFAULT_TIMEOUT_MS, controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  typeof timer.unref == "function" && timer.unref();
  try {
    let res = await fetchFn(
      `${baseUrl}/product.v1.ConversationService/GetConversation`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify({ conversationId: trimmedId }),
        signal: controller.signal
      }
    );
    if (!res.ok) return null;
    let data = await res.json(), projectId = typeof data?.metadata?.projectId == "string" ? data.metadata.projectId.trim() : "";
    if (!projectId || isStandaloneProjectId(projectId)) return null;
    let environmentId = typeof data?.metadata?.environmentId == "string" ? data.metadata.environmentId.trim() : "";
    return {
      projectId,
      ...environmentId ? { environmentId } : {}
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
async function createAntigravityConversation(input, options = {}) {
  let lsAddress = (options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "").trim(), csrfToken = (options.csrfToken ?? process.env.ANTIGRAVITY_CSRF_TOKEN ?? "").trim();
  if (!lsAddress || !csrfToken)
    throw new Error("Antigravity ConversationService is unavailable (missing address or token).");
  let baseUrl = isLoopbackAddress(lsAddress);
  if (!baseUrl)
    throw new Error("Refusing to call non-loopback ConversationService address.");
  let prompt = typeof input.prompt == "string" ? input.prompt.trim() : "";
  if (!prompt)
    throw new Error("Cannot create conversation with an empty prompt.");
  let fetchFn = options.fetchFn ?? globalThis.fetch;
  if (typeof fetchFn != "function")
    throw new Error("Fetch API is unavailable.");
  let body = {
    prompt: [{ text: prompt }]
  }, rawTitle = typeof input.title == "string" ? input.title.trim() : "";
  rawTitle && (body.title = sanitizePreviewText(rawTitle, 120));
  let rawProjectId = typeof input.projectId == "string" ? input.projectId.trim() : "";
  if (rawProjectId && !isStandaloneProjectId(rawProjectId)) {
    body.projectId = rawProjectId;
    let rawEnvironmentId = typeof input.environmentId == "string" ? input.environmentId.trim() : "";
    rawEnvironmentId && (body.environmentId = rawEnvironmentId);
  }
  if (Array.isArray(input.tags) && input.tags.length > 0) {
    let cleanTags = input.tags.map((t) => typeof t == "string" ? t.trim() : "").filter(Boolean);
    cleanTags.length > 0 && (body.tags = cleanTags);
  }
  let rawModel = typeof input.model == "string" ? input.model.trim() : "";
  rawModel && (body.model = rawModel);
  let timeoutMs = typeof options.timeoutMs == "number" && options.timeoutMs > 0 ? options.timeoutMs : CREATE_TIMEOUT_MS, controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
  typeof timer.unref == "function" && timer.unref();
  try {
    let res = await fetchFn(
      `${baseUrl}/product.v1.ConversationService/CreateConversation`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrfToken
        },
        body: JSON.stringify(body),
        signal: controller.signal
      }
    );
    if (!res.ok)
      throw new Error(`CreateConversation failed (HTTP ${res.status})`);
    let data = await res.json(), conversationId = typeof data?.conversation?.id == "string" ? data.conversation.id.trim() : "";
    if (!conversationId)
      throw new Error("CreateConversation returned no conversation ID.");
    let customTitle = typeof data?.conversation?.annotations?.title == "string" ? data.conversation.annotations.title.trim() : "", summaryTitle = typeof data?.conversation?.state?.summary == "string" ? data.conversation.state.summary.trim() : "";
    return { conversationId, title: customTitle || summaryTitle || null };
  } finally {
    clearTimeout(timer);
  }
}

// src/server/remoteSnapshots.ts
import fs8 from "node:fs";
import { createRequire as createRequire3 } from "node:module";
import path6 from "node:path";

// src/server/db.ts
import fs5 from "node:fs";
import { createRequire as createRequire2 } from "node:module";
import path4 from "node:path";
function loadDatabaseSync2() {
  let req = createRequire2(import.meta.url), origEmit = process.emitWarning;
  process.emitWarning = ((warning, ...args) => {
    let msg = typeof warning == "string" ? warning : warning?.message ?? "";
    if (!((typeof args[0] == "string" ? args[0] : args[0]?.type ?? warning?.name ?? "") === "ExperimentalWarning" && /sqlite/i.test(msg)))
      return origEmit.call(process, warning, ...args);
  });
  try {
    return req("node:sqlite").DatabaseSync;
  } finally {
    process.emitWarning = origEmit;
  }
}
var DatabaseSync2 = loadDatabaseSync2(), ENRICHMENT_SCHEMA_VERSION = "6";
function parseErrorTriageJson(raw) {
  if (typeof raw != "string" || !raw) return null;
  try {
    let parsed = JSON.parse(raw);
    if (parsed && (parsed.verdict === "error" || parsed.verdict === "expected") && typeof parsed.headline == "string")
      return {
        verdict: parsed.verdict,
        kind: typeof parsed.kind == "string" ? parsed.kind : "unknown",
        headline: parsed.headline,
        detail: typeof parsed.detail == "string" ? parsed.detail : null,
        explanation: typeof parsed.explanation == "string" ? parsed.explanation : null,
        searchQuery: typeof parsed.searchQuery == "string" ? parsed.searchQuery : null,
        ...parsed.internal ? { internal: !0 } : {}
      };
  } catch {
  }
  return null;
}
var TrackerDatabase = class {
  db;
  dbPath;
  constructor(dataDir) {
    if (fs5.mkdirSync(dataDir, { recursive: !0, mode: 448 }), this.dbPath = path4.join(dataDir, "tracker.sqlite"), this.db = new DatabaseSync2(this.dbPath), this.db.exec("PRAGMA journal_mode = WAL;"), this.db.exec("PRAGMA foreign_keys = ON;"), this.db.exec("PRAGMA busy_timeout = 5000;"), process.platform !== "win32")
      for (let [target, mode] of [
        [dataDir, 448],
        [this.dbPath, 384],
        [`${this.dbPath}-wal`, 384],
        [`${this.dbPath}-shm`, 384]
      ])
        try {
          fs5.existsSync(target) && fs5.chmodSync(target, mode);
        } catch {
        }
    this.migrate(), this.syncDefaultPricing();
  }
  close() {
    this.db.close();
  }
  migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS indexed_files (
        path TEXT PRIMARY KEY,
        file_size INTEGER NOT NULL,
        mtime_ms REAL NOT NULL,
        last_offset INTEGER NOT NULL DEFAULT 0,
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS conversations (
        conversation_id TEXT PRIMARY KEY,
        host_id TEXT NOT NULL DEFAULT 'local',
        project_name TEXT,
        title TEXT NOT NULL,
        title_source TEXT NOT NULL DEFAULT 'prompt',
        first_prompt_preview TEXT,
        surface TEXT NOT NULL,
        transcript_path TEXT NOT NULL,
        project_path TEXT NOT NULL,
        project_source TEXT NOT NULL,
        parent_conversation_id TEXT,
        subagent_role TEXT,
        subagent_type TEXT,
        swarm_role TEXT,
        swarm_title TEXT,
        swarm_tasks_json TEXT NOT NULL DEFAULT '{}',
        started_at_ms INTEGER NOT NULL,
        ended_at_ms INTEGER NOT NULL,
        termination_reason TEXT,
        models_json TEXT NOT NULL,
        slash_commands_json TEXT NOT NULL,
        skills_used_json TEXT NOT NULL,
        has_live_hooks INTEGER NOT NULL DEFAULT 0,
        has_token_telemetry INTEGER NOT NULL DEFAULT 1,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        cache_read_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        peak_context_tokens INTEGER NOT NULL DEFAULT 0,
        telemetry_source TEXT NOT NULL DEFAULT 'transcript',
        context_limit_tokens INTEGER,
        peak_live_context_tokens INTEGER NOT NULL DEFAULT 0,
        peak_fill_ratio REAL NOT NULL DEFAULT 0,
        thinking_tokens INTEGER,
        response_tokens INTEGER,
        compaction_count INTEGER NOT NULL DEFAULT 0,
        run_status TEXT NOT NULL DEFAULT 'idle',
        lifecycle_status TEXT NOT NULL DEFAULT 'active',
        db_mtime_ms REAL NOT NULL DEFAULT 0,
        db_wal_size INTEGER NOT NULL DEFAULT 0,
        active_ms INTEGER NOT NULL DEFAULT 0,
        model_ms INTEGER NOT NULL DEFAULT 0,
        tool_wall_ms INTEGER NOT NULL DEFAULT 0,
        tool_sum_ms INTEGER NOT NULL DEFAULT 0,
        user_idle_ms INTEGER NOT NULL DEFAULT 0,
        wall_clock_ms INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        diagnostics_json TEXT NOT NULL DEFAULT '[]',
        files_touched_json TEXT NOT NULL DEFAULT '[]',
        indexed_at_ms INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_conversations_project ON conversations(project_path);
      CREATE INDEX IF NOT EXISTS idx_conversations_parent ON conversations(parent_conversation_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_ended ON conversations(ended_at_ms DESC);

      CREATE TABLE IF NOT EXISTS turns (
        conversation_id TEXT NOT NULL,
        turn_index INTEGER NOT NULL,
        prompt_preview TEXT NOT NULL,
        slash_command TEXT,
        started_at_ms INTEGER NOT NULL,
        ended_at_ms INTEGER NOT NULL,
        active_ms INTEGER NOT NULL,
        model_ms INTEGER NOT NULL,
        tool_wall_ms INTEGER NOT NULL,
        user_idle_before_ms INTEGER NOT NULL,
        input_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        PRIMARY KEY (conversation_id, turn_index),
        FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS planner_steps (
        conversation_id TEXT NOT NULL,
        seq_index INTEGER NOT NULL,
        step_index INTEGER NOT NULL,
        turn_index INTEGER NOT NULL,
        model TEXT NOT NULL,
        created_at_ms INTEGER NOT NULL,
        completed_at_ms INTEGER,
        model_duration_ms INTEGER NOT NULL,
        input_tokens INTEGER NOT NULL,
        cache_read_tokens INTEGER NOT NULL,
        output_tokens INTEGER NOT NULL,
        total_context_tokens INTEGER NOT NULL,
        is_cache_miss INTEGER NOT NULL DEFAULT 0,
        cache_miss_cause TEXT,
        thinking_chars INTEGER NOT NULL DEFAULT 0,
        content_chars INTEGER NOT NULL DEFAULT 0,
        tool_call_count INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        attributed_summary TEXT NOT NULL DEFAULT '',
        live_context_tokens INTEGER,
        context_limit_tokens INTEGER,
        thinking_tokens INTEGER,
        response_tokens INTEGER,
        is_compaction INTEGER NOT NULL DEFAULT 0,
        compacted_tokens INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (conversation_id, seq_index),
        FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS tool_calls (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL,
        step_index INTEGER NOT NULL,
        planner_step_index INTEGER NOT NULL,
        turn_index INTEGER NOT NULL,
        tool_call_id TEXT,
        tool_name TEXT NOT NULL,
        category TEXT NOT NULL,
        mcp_server TEXT,
        skill_name TEXT,
        skill_plugin TEXT,
        target_path TEXT,
        child_conversation_id TEXT,
        child_conversation_ids_json TEXT NOT NULL DEFAULT '[]',
        started_at_ms INTEGER,
        completed_at_ms INTEGER,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        args_preview TEXT NOT NULL DEFAULT '',
        result_bytes INTEGER NOT NULL DEFAULT 0,
        est_result_tokens INTEGER NOT NULL DEFAULT 0,
        attributed_input_tokens INTEGER NOT NULL DEFAULT 0,
        compounded_cache_tokens INTEGER NOT NULL DEFAULT 0,
        is_error INTEGER NOT NULL DEFAULT 0,
        error_preview TEXT,
        FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_tool_calls_conv ON tool_calls(conversation_id, step_index);
      CREATE INDEX IF NOT EXISTS idx_tool_calls_child ON tool_calls(child_conversation_id);

      CREATE TABLE IF NOT EXISTS hook_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts_ms INTEGER NOT NULL,
        hook_event_name TEXT NOT NULL,
        conversation_id TEXT NOT NULL,
        workspace_paths_json TEXT NOT NULL DEFAULT '[]',
        transcript_path TEXT,
        model_name TEXT,
        cwd TEXT,
        step_idx INTEGER,
        invocation_num INTEGER,
        termination_reason TEXT,
        error TEXT,
        last_user_input TEXT,
        tool_call_id TEXT,
        tool_name TEXT,
        arg_bytes INTEGER,
        dedup_key TEXT UNIQUE
      );

      CREATE INDEX IF NOT EXISTS idx_hook_events_conv ON hook_events(conversation_id, ts_ms);

      CREATE TABLE IF NOT EXISTS project_overrides (
        conversation_id TEXT PRIMARY KEY,
        project_path TEXT NOT NULL,
        updated_at_ms INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS model_pricing (
        id TEXT PRIMARY KEY,
        pattern TEXT NOT NULL,
        label TEXT NOT NULL,
        input_per_1m REAL NOT NULL,
        cache_read_per_1m REAL NOT NULL,
        output_per_1m REAL NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1,
        retired INTEGER,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS model_error_signals (
        conversation_id TEXT NOT NULL,
        model TEXT NOT NULL,
        error_ts_ms INTEGER NOT NULL,
        reason TEXT NOT NULL,
        PRIMARY KEY (conversation_id, model),
        FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS remote_hosts (
        host_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        source_file TEXT NOT NULL,
        file_size INTEGER NOT NULL DEFAULT 0,
        file_mtime_ms REAL NOT NULL DEFAULT 0,
        last_synced_at_ms INTEGER NOT NULL,
        conversation_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT
      );
    `), this.db.prepare("PRAGMA table_info(planner_steps)").all().some((c) => c.name === "seq_index") || this.db.exec(`
        DROP TABLE IF EXISTS planner_steps;
        CREATE TABLE planner_steps (
          conversation_id TEXT NOT NULL,
          seq_index INTEGER NOT NULL,
          step_index INTEGER NOT NULL,
          turn_index INTEGER NOT NULL,
          model TEXT NOT NULL,
          created_at_ms INTEGER NOT NULL,
          completed_at_ms INTEGER,
          model_duration_ms INTEGER NOT NULL,
          input_tokens INTEGER NOT NULL,
          cache_read_tokens INTEGER NOT NULL,
          output_tokens INTEGER NOT NULL,
          total_context_tokens INTEGER NOT NULL,
          is_cache_miss INTEGER NOT NULL DEFAULT 0,
          cache_miss_cause TEXT,
          thinking_chars INTEGER NOT NULL DEFAULT 0,
          content_chars INTEGER NOT NULL DEFAULT 0,
          tool_call_count INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL,
          attributed_summary TEXT NOT NULL DEFAULT '',
          live_context_tokens INTEGER,
          context_limit_tokens INTEGER,
          thinking_tokens INTEGER,
          response_tokens INTEGER,
          is_compaction INTEGER NOT NULL DEFAULT 0,
          compacted_tokens INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (conversation_id, seq_index),
          FOREIGN KEY (conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
        );
        DELETE FROM indexed_files WHERE path LIKE '%transcript%';
      `);
    let psCols = new Set(
      this.db.prepare("PRAGMA table_info(planner_steps)").all().map((c) => c.name)
    );
    for (let [colName, colDef] of [
      ["live_context_tokens", "INTEGER"],
      ["context_limit_tokens", "INTEGER"],
      ["thinking_tokens", "INTEGER"],
      ["response_tokens", "INTEGER"],
      ["is_compaction", "INTEGER NOT NULL DEFAULT 0"],
      ["compacted_tokens", "INTEGER NOT NULL DEFAULT 0"]
    ])
      psCols.has(colName) || this.db.exec(`ALTER TABLE planner_steps ADD COLUMN ${colName} ${colDef};`);
    let convCols = this.db.prepare("PRAGMA table_info(conversations)").all(), convColSet = new Set(convCols.map((c) => c.name));
    for (let [colName, colDef] of [
      ["host_id", "TEXT NOT NULL DEFAULT 'local'"],
      ["project_name", "TEXT"],
      ["has_token_telemetry", "INTEGER NOT NULL DEFAULT 1"],
      ["swarm_role", "TEXT"],
      ["swarm_title", "TEXT"],
      ["swarm_tasks_json", "TEXT NOT NULL DEFAULT '{}'"],
      ["title_source", "TEXT NOT NULL DEFAULT 'prompt'"],
      ["first_prompt_preview", "TEXT"],
      ["telemetry_source", "TEXT NOT NULL DEFAULT 'transcript'"],
      ["context_limit_tokens", "INTEGER"],
      ["peak_live_context_tokens", "INTEGER NOT NULL DEFAULT 0"],
      ["peak_fill_ratio", "REAL NOT NULL DEFAULT 0"],
      ["thinking_tokens", "INTEGER"],
      ["response_tokens", "INTEGER"],
      ["compaction_count", "INTEGER NOT NULL DEFAULT 0"],
      ["run_status", "TEXT NOT NULL DEFAULT 'idle'"],
      ["lifecycle_status", "TEXT NOT NULL DEFAULT 'active'"],
      ["db_mtime_ms", "REAL NOT NULL DEFAULT 0"],
      ["db_wal_size", "INTEGER NOT NULL DEFAULT 0"]
    ])
      convColSet.has(colName) || this.db.exec(`ALTER TABLE conversations ADD COLUMN ${colName} ${colDef};`);
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_conversations_host ON conversations(host_id);
      CREATE INDEX IF NOT EXISTS idx_conversations_host_project ON conversations(host_id, project_path);
    `);
    let tcCols = this.db.prepare("PRAGMA table_info(tool_calls)").all();
    tcCols.some((c) => c.name === "child_conversation_ids_json") || this.db.exec(
      "ALTER TABLE tool_calls ADD COLUMN child_conversation_ids_json TEXT NOT NULL DEFAULT '[]';"
    );
    for (let [colName, colDef] of [
      ["exit_code", "INTEGER"],
      ["error_triage_json", "TEXT"],
      ["agent_take", "TEXT"]
    ])
      tcCols.some((c) => c.name === colName) || this.db.exec(`ALTER TABLE tool_calls ADD COLUMN ${colName} ${colDef};`);
    this.db.prepare("PRAGMA table_info(model_pricing)").all().some((c) => c.name === "retired") || this.db.exec("ALTER TABLE model_pricing ADD COLUMN retired INTEGER;");
    let versionRow = this.db.prepare("PRAGMA user_version").get();
    Number(versionRow?.user_version ?? 0) < 9 && this.db.exec(`
        DELETE FROM indexed_files WHERE path LIKE '%transcript%';
        PRAGMA user_version = 9;
      `);
  }
  syncDefaultPricing() {
    let SEEDED_META_KEY = "seeded_builtin_pricing_ids_json", LEGACY_ORIGINAL_IDS = [
      "gemini-2.5-pro",
      "gemini-2.5-flash",
      "gemini-2.0-flash",
      "claude-sonnet-4",
      "claude-opus-4"
    ], metaRow = this.db.prepare("SELECT value FROM app_meta WHERE key = ?").get(SEEDED_META_KEY), existingRows = this.db.prepare(
      "SELECT id, pattern, input_per_1m, cache_read_per_1m, output_per_1m, sort_order FROM model_pricing"
    ).all(), insertRule = this.db.prepare(`
      INSERT INTO model_pricing (
        id, pattern, label, input_per_1m, cache_read_per_1m, output_per_1m, enabled, retired, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `), upsertMeta = this.db.prepare(`
      INSERT INTO app_meta (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `);
    if (existingRows.length === 0 && !metaRow) {
      this.db.exec("BEGIN");
      try {
        DEFAULT_PRICING_RULES.forEach((rule, index) => {
          insertRule.run(
            rule.id,
            rule.pattern,
            rule.label,
            rule.inputPer1M,
            rule.cacheReadPer1M,
            rule.outputPer1M,
            rule.enabled ? 1 : 0,
            typeof rule.retired == "boolean" ? rule.retired ? 1 : 0 : null,
            index
          );
        }), upsertMeta.run(
          SEEDED_META_KEY,
          JSON.stringify(DEFAULT_PRICING_RULES.map((r) => r.id))
        ), this.db.exec("COMMIT");
      } catch (err) {
        throw this.db.exec("ROLLBACK"), err;
      }
      return;
    }
    let defaultById = new Map(DEFAULT_PRICING_RULES.map((r) => [r.id, r])), seededIds = null;
    if (typeof metaRow?.value == "string")
      try {
        let parsed = JSON.parse(metaRow.value);
        Array.isArray(parsed) && (seededIds = new Set(parsed.map((v) => String(v))));
      } catch {
        seededIds = null;
      }
    let existingIds = new Set(existingRows.map((r) => String(r.id)));
    if (!seededIds) {
      seededIds = new Set(LEGACY_ORIGINAL_IDS);
      for (let id of existingIds)
        defaultById.has(id) && seededIds.add(id);
    }
    let missingDefaults = DEFAULT_PRICING_RULES.filter(
      (r) => !seededIds.has(r.id) && !existingIds.has(r.id)
    ), legacyUpdates = [];
    for (let row of existingRows) {
      let id = String(row.id), legacy = LEGACY_DEFAULT_PRICING_UPDATES[id], currentDefault = defaultById.get(id);
      !legacy || !currentDefault || String(row.pattern).trim() === legacy.pattern && Number(row.input_per_1m) === legacy.inputPer1M && Number(row.cache_read_per_1m) === legacy.cacheReadPer1M && Number(row.output_per_1m) === legacy.outputPer1M && legacyUpdates.push({
        id,
        inputPer1M: currentDefault.inputPer1M,
        cacheReadPer1M: currentDefault.cacheReadPer1M,
        outputPer1M: currentDefault.outputPer1M
      });
    }
    if (!(metaRow && missingDefaults.length === 0 && legacyUpdates.length === 0)) {
      this.db.exec("BEGIN");
      try {
        if (legacyUpdates.length > 0) {
          let updateLegacy = this.db.prepare(
            "UPDATE model_pricing SET input_per_1m = ?, cache_read_per_1m = ?, output_per_1m = ? WHERE id = ?"
          );
          for (let u of legacyUpdates)
            updateLegacy.run(u.inputPer1M, u.cacheReadPer1M, u.outputPer1M, u.id);
        }
        if (missingDefaults.length > 0) {
          let activeMissing = missingDefaults.filter((r) => !r.retired), retiredMissing = missingDefaults.filter((r) => !!r.retired), minSort = existingRows.reduce(
            (m, r) => Math.min(m, Number(r.sort_order)),
            0
          ), maxSort = existingRows.reduce(
            (m, r) => Math.max(m, Number(r.sort_order)),
            -1
          ), nextActiveSort = minSort - activeMissing.length;
          for (let rule of activeMissing)
            insertRule.run(
              rule.id,
              rule.pattern,
              rule.label,
              rule.inputPer1M,
              rule.cacheReadPer1M,
              rule.outputPer1M,
              rule.enabled ? 1 : 0,
              typeof rule.retired == "boolean" ? rule.retired ? 1 : 0 : null,
              nextActiveSort++
            ), seededIds.add(rule.id);
          for (let rule of retiredMissing)
            maxSort += 1, insertRule.run(
              rule.id,
              rule.pattern,
              rule.label,
              rule.inputPer1M,
              rule.cacheReadPer1M,
              rule.outputPer1M,
              rule.enabled ? 1 : 0,
              typeof rule.retired == "boolean" ? rule.retired ? 1 : 0 : null,
              maxSort
            ), seededIds.add(rule.id);
        }
        upsertMeta.run(SEEDED_META_KEY, JSON.stringify(Array.from(seededIds))), this.db.exec("COMMIT");
      } catch (err) {
        throw this.db.exec("ROLLBACK"), err;
      }
    }
  }
  getIndexedFile(filePath) {
    let row = this.db.prepare(
      "SELECT path, file_size, mtime_ms, last_offset, updated_at_ms FROM indexed_files WHERE path = ?"
    ).get(filePath);
    return row ? {
      path: String(row.path),
      fileSize: Number(row.file_size),
      mtimeMs: Number(row.mtime_ms),
      lastOffset: Number(row.last_offset),
      updatedAtMs: Number(row.updated_at_ms)
    } : null;
  }
  upsertIndexedFile(entry) {
    this.db.prepare(`
        INSERT INTO indexed_files (path, file_size, mtime_ms, last_offset, updated_at_ms)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(path) DO UPDATE SET
          file_size = excluded.file_size,
          mtime_ms = excluded.mtime_ms,
          last_offset = excluded.last_offset,
          updated_at_ms = excluded.updated_at_ms
      `).run(
      entry.path,
      entry.fileSize,
      entry.mtimeMs,
      entry.lastOffset,
      entry.updatedAtMs
    );
  }
  insertHookEvents(events) {
    if (events.length === 0) return;
    let stmt = this.db.prepare(`
      INSERT OR IGNORE INTO hook_events (
        ts_ms, hook_event_name, conversation_id, workspace_paths_json,
        transcript_path, model_name, cwd, step_idx, invocation_num,
        termination_reason, error, last_user_input, tool_call_id,
        tool_name, arg_bytes, dedup_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    this.db.exec("BEGIN");
    try {
      for (let ev of events)
        stmt.run(
          ev.tsMs,
          ev.hookEventName,
          ev.conversationId,
          JSON.stringify(ev.workspacePaths),
          ev.transcriptPath,
          ev.modelName,
          ev.cwd,
          ev.stepIdx,
          ev.invocationNum,
          ev.terminationReason,
          ev.error,
          ev.lastUserInput,
          ev.toolCallId,
          ev.toolName,
          ev.argBytes,
          ev.dedupKey
        );
      this.db.exec("COMMIT");
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
  }
  getHookEventsForConversation(conversationId) {
    return this.db.prepare(
      "SELECT * FROM hook_events WHERE conversation_id = ? ORDER BY ts_ms ASC, id ASC"
    ).all(conversationId).map((r) => ({
      id: Number(r.id),
      tsMs: Number(r.ts_ms),
      hookEventName: String(r.hook_event_name),
      conversationId: String(r.conversation_id),
      workspacePaths: safeJsonParse(r.workspace_paths_json, []),
      transcriptPath: r.transcript_path ? String(r.transcript_path) : null,
      modelName: r.model_name ? String(r.model_name) : null,
      cwd: r.cwd ? String(r.cwd) : null,
      stepIdx: r.step_idx !== null && r.step_idx !== void 0 ? Number(r.step_idx) : null,
      invocationNum: r.invocation_num !== null && r.invocation_num !== void 0 ? Number(r.invocation_num) : null,
      terminationReason: r.termination_reason ? String(r.termination_reason) : null,
      error: r.error ? String(r.error) : null,
      lastUserInput: r.last_user_input ? String(r.last_user_input) : null,
      toolCallId: r.tool_call_id ? String(r.tool_call_id) : null,
      toolName: r.tool_name ? String(r.tool_name) : null,
      argBytes: r.arg_bytes !== null && r.arg_bytes !== void 0 ? Number(r.arg_bytes) : null
    }));
  }
  getHookTranscriptPaths() {
    return this.db.prepare(`
        SELECT conversation_id, MAX(transcript_path) AS transcript_path
        FROM hook_events
        WHERE transcript_path IS NOT NULL AND transcript_path != ''
        GROUP BY conversation_id
      `).all().map((r) => ({
      conversationId: String(r.conversation_id),
      transcriptPath: String(r.transcript_path)
    }));
  }
  getLatestHookTsForConversation(conversationId) {
    let row = this.db.prepare("SELECT MAX(ts_ms) AS max_ts FROM hook_events WHERE conversation_id = ?").get(conversationId);
    return row?.max_ts ? Number(row.max_ts) : 0;
  }
  getProjectOverride(conversationId) {
    let row = this.db.prepare("SELECT project_path, updated_at_ms FROM project_overrides WHERE conversation_id = ?").get(conversationId);
    return row ? {
      projectPath: String(row.project_path),
      updatedAtMs: Number(row.updated_at_ms)
    } : null;
  }
  setProjectOverride(conversationId, projectPath) {
    let now = Date.now();
    this.db.exec("BEGIN");
    try {
      this.db.prepare(`
          INSERT INTO project_overrides (conversation_id, project_path, updated_at_ms)
          VALUES (?, ?, ?)
          ON CONFLICT(conversation_id) DO UPDATE SET
            project_path = excluded.project_path,
            updated_at_ms = excluded.updated_at_ms
        `).run(conversationId, projectPath, now), this.db.prepare(`
          UPDATE conversations
          SET project_path = ?, project_source = 'manual'
          WHERE conversation_id = ? OR parent_conversation_id = ?
        `).run(projectPath, conversationId, conversationId), this.db.exec("COMMIT");
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
  }
  getPricingRules() {
    return this.db.prepare(
      "SELECT id, pattern, label, input_per_1m, cache_read_per_1m, output_per_1m, enabled, retired FROM model_pricing ORDER BY sort_order ASC, id ASC"
    ).all().map((r) => ({
      id: String(r.id),
      pattern: String(r.pattern),
      label: String(r.label),
      inputPer1M: Number(r.input_per_1m),
      cacheReadPer1M: Number(r.cache_read_per_1m),
      outputPer1M: Number(r.output_per_1m),
      enabled: Number(r.enabled) === 1,
      ...r.retired !== null && r.retired !== void 0 ? { retired: Number(r.retired) === 1 } : {}
    }));
  }
  savePricingRules(rules) {
    this.db.exec("BEGIN");
    try {
      this.db.exec("DELETE FROM model_pricing");
      let insert = this.db.prepare(`
        INSERT INTO model_pricing (
          id, pattern, label, input_per_1m, cache_read_per_1m, output_per_1m, enabled, retired, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      rules.forEach((rule, idx) => {
        insert.run(
          rule.id,
          rule.pattern,
          rule.label,
          rule.inputPer1M,
          rule.cacheReadPer1M,
          rule.outputPer1M,
          rule.enabled ? 1 : 0,
          typeof rule.retired == "boolean" ? rule.retired ? 1 : 0 : null,
          idx
        );
      }), this.db.exec("COMMIT");
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
  }
  getAppMeta(key) {
    let row = this.db.prepare("SELECT value FROM app_meta WHERE key = ?").get(key);
    return typeof row?.value == "string" ? row.value : null;
  }
  setAppMeta(key, value) {
    this.db.prepare(
      `
        INSERT INTO app_meta (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `
    ).run(key, value);
  }
  deleteAppMeta(key) {
    this.db.prepare("DELETE FROM app_meta WHERE key = ?").run(key);
  }
  getUpdateCheckCache() {
    let raw = this.getAppMeta("update_check_cache");
    if (!raw) return null;
    try {
      let parsed = JSON.parse(raw);
      if (!parsed || typeof parsed != "object" || typeof parsed.checkedAtMs != "number" || !Number.isFinite(parsed.checkedAtMs) || parsed.checkedAtMs <= 0 || typeof parsed.latestVersion != "string" || !parsed.latestVersion.trim())
        return null;
      let source = parsed.source === "github_release" || parsed.source === "manifest" ? parsed.source : void 0;
      return {
        checkedAtMs: parsed.checkedAtMs,
        latestVersion: parsed.latestVersion.trim(),
        ...typeof parsed.releaseUrl == "string" && parsed.releaseUrl.trim() ? { releaseUrl: parsed.releaseUrl.trim() } : {},
        ...source ? { source } : {}
      };
    } catch {
      return null;
    }
  }
  saveUpdateCheckCache(entry) {
    if (!entry) {
      this.deleteAppMeta("update_check_cache");
      return;
    }
    this.setAppMeta("update_check_cache", JSON.stringify(entry));
  }
  getUpdateCheckErrorAtMs() {
    let raw = this.getAppMeta("update_check_error_at_ms");
    if (!raw) return null;
    let num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  saveUpdateCheckErrorAtMs(tsMs) {
    if (tsMs === null || !Number.isFinite(tsMs) || tsMs <= 0) {
      this.deleteAppMeta("update_check_error_at_ms");
      return;
    }
    this.setAppMeta("update_check_error_at_ms", String(Math.trunc(tsMs)));
  }
  getDismissedUpdateVersion() {
    let raw = this.getAppMeta("dismissed_update_version");
    if (!raw) return null;
    let trimmed = raw.trim();
    return trimmed || null;
  }
  saveDismissedUpdateVersion(version) {
    let trimmed = typeof version == "string" ? version.trim() : "";
    if (!trimmed) {
      this.deleteAppMeta("dismissed_update_version");
      return;
    }
    this.setAppMeta("dismissed_update_version", trimmed);
  }
  getAutoUpdateCheckEnabled() {
    let raw = this.getAppMeta("auto_update_check_enabled");
    if (raw === null) return !1;
    let normalized = raw.trim().toLowerCase();
    return normalized === "1" || normalized === "true";
  }
  saveAutoUpdateCheckEnabled(enabled) {
    this.setAppMeta("auto_update_check_enabled", enabled ? "1" : "0");
  }
  getBillingPlan() {
    let val = this.getAppMeta("billing_plan_id");
    return normalizeBillingPlanId(val);
  }
  saveBillingPlan(plan) {
    let safePlan = normalizeBillingPlanId(plan);
    this.setAppMeta("billing_plan_id", safePlan);
  }
  updateConversationRunStatus(conversationId, runStatus) {
    this.db.prepare("UPDATE conversations SET run_status = ? WHERE conversation_id = ?").run(runStatus, conversationId);
  }
  getLocalRunningConversations() {
    return this.db.prepare(
      "SELECT conversation_id, surface, run_status FROM conversations WHERE host_id = ? AND run_status = 'running'"
    ).all(LOCAL_HOST_ID).map((row) => ({
      conversationId: row.conversation_id,
      surface: row.surface === "antigravity" || row.surface === "cli" || row.surface === "ide" || row.surface === "unknown" ? row.surface : "unknown",
      runStatus: "running"
    }));
  }
  updateConversationLifecycleStatus(conversationId, lifecycleStatus) {
    this.db.prepare("UPDATE conversations SET lifecycle_status = ? WHERE conversation_id = ?").run(lifecycleStatus, conversationId);
  }
  getLocalLifecycleSnapshot() {
    return this.db.prepare(
      "SELECT conversation_id, surface, lifecycle_status FROM conversations WHERE host_id = ?"
    ).all(LOCAL_HOST_ID).map((row) => ({
      conversationId: row.conversation_id,
      surface: row.surface === "antigravity" || row.surface === "cli" || row.surface === "ide" || row.surface === "unknown" ? row.surface : "unknown",
      lifecycleStatus: row.lifecycle_status === "archived" || row.lifecycle_status === "deleted" ? row.lifecycle_status : "active"
    }));
  }
  upsertConversation(input) {
    let hostId = input.hostId?.trim() || LOCAL_HOST_ID, remoteProjectName = typeof input.remoteProjectName == "string" && input.remoteProjectName.trim() ? input.remoteProjectName.trim() : null;
    this.db.exec("BEGIN");
    try {
      if (this.db.prepare(`
          INSERT INTO conversations (
            conversation_id, host_id, project_name, title, title_source, first_prompt_preview, surface, transcript_path, project_path, project_source,
            parent_conversation_id, subagent_role, subagent_type,
            swarm_role, swarm_title, swarm_tasks_json,
            started_at_ms, ended_at_ms, termination_reason,
            models_json, slash_commands_json, skills_used_json, has_live_hooks, has_token_telemetry,
            input_tokens, cache_read_tokens, output_tokens, peak_context_tokens,
            telemetry_source, context_limit_tokens, peak_live_context_tokens, peak_fill_ratio,
            thinking_tokens, response_tokens, compaction_count, run_status, lifecycle_status, db_mtime_ms, db_wal_size,
            active_ms, model_ms, tool_wall_ms, tool_sum_ms, user_idle_ms, wall_clock_ms,
            error_count, diagnostics_json, files_touched_json, indexed_at_ms
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(conversation_id) DO UPDATE SET
            host_id = excluded.host_id,
            project_name = COALESCE(excluded.project_name, conversations.project_name),
            title = excluded.title,
            title_source = excluded.title_source,
            first_prompt_preview = COALESCE(excluded.first_prompt_preview, conversations.first_prompt_preview),
            surface = excluded.surface,
            transcript_path = excluded.transcript_path,
            project_path = excluded.project_path,
            project_source = excluded.project_source,
            parent_conversation_id = excluded.parent_conversation_id,
            subagent_role = excluded.subagent_role,
            subagent_type = excluded.subagent_type,
            swarm_role = excluded.swarm_role,
            swarm_title = excluded.swarm_title,
            swarm_tasks_json = excluded.swarm_tasks_json,
            started_at_ms = excluded.started_at_ms,
            ended_at_ms = excluded.ended_at_ms,
            termination_reason = excluded.termination_reason,
            models_json = excluded.models_json,
            slash_commands_json = excluded.slash_commands_json,
            skills_used_json = excluded.skills_used_json,
            has_live_hooks = excluded.has_live_hooks,
            has_token_telemetry = excluded.has_token_telemetry,
            input_tokens = excluded.input_tokens,
            cache_read_tokens = excluded.cache_read_tokens,
            output_tokens = excluded.output_tokens,
            peak_context_tokens = excluded.peak_context_tokens,
            telemetry_source = excluded.telemetry_source,
            context_limit_tokens = excluded.context_limit_tokens,
            peak_live_context_tokens = excluded.peak_live_context_tokens,
            peak_fill_ratio = excluded.peak_fill_ratio,
            thinking_tokens = excluded.thinking_tokens,
            response_tokens = excluded.response_tokens,
            compaction_count = excluded.compaction_count,
            run_status = excluded.run_status,
            lifecycle_status = excluded.lifecycle_status,
            db_mtime_ms = excluded.db_mtime_ms,
            db_wal_size = excluded.db_wal_size,
            active_ms = excluded.active_ms,
            model_ms = excluded.model_ms,
            tool_wall_ms = excluded.tool_wall_ms,
            tool_sum_ms = excluded.tool_sum_ms,
            user_idle_ms = excluded.user_idle_ms,
            wall_clock_ms = excluded.wall_clock_ms,
            error_count = excluded.error_count,
            diagnostics_json = excluded.diagnostics_json,
            files_touched_json = excluded.files_touched_json,
            indexed_at_ms = excluded.indexed_at_ms
        `).run(
        input.conversationId,
        hostId,
        remoteProjectName,
        input.title,
        input.titleSource ?? "prompt",
        input.firstPromptPreview ?? null,
        input.surface,
        input.transcriptPath,
        input.projectPath,
        input.projectSource,
        input.parentConversationId,
        input.subagentRole,
        input.subagentType,
        input.swarmRole ?? null,
        input.swarmTitle ?? null,
        JSON.stringify(input.swarmTasks ?? {}),
        input.startedAtMs,
        input.endedAtMs,
        input.terminationReason,
        JSON.stringify(input.models),
        JSON.stringify(input.slashCommands),
        JSON.stringify(input.skillsUsed),
        input.hasLiveHooks ? 1 : 0,
        input.hasTokenTelemetry ? 1 : 0,
        input.inputTokens,
        input.cacheReadTokens,
        input.outputTokens,
        input.peakContextTokens,
        input.telemetrySource ?? "transcript",
        input.contextLimitTokens ?? null,
        input.peakLiveContextTokens ?? 0,
        input.peakFillRatio ?? 0,
        input.thinkingTokens ?? null,
        input.responseTokens ?? null,
        input.compactionCount ?? 0,
        input.runStatus ?? "idle",
        input.lifecycleStatus ?? "active",
        input.dbMtimeMs ?? 0,
        input.dbWalSize ?? 0,
        input.activeMs,
        input.modelMs,
        input.toolWallMs,
        input.toolSumMs,
        input.userIdleMs,
        input.wallClockMs,
        input.errorCount,
        JSON.stringify(input.diagnostics),
        JSON.stringify(input.filesTouched),
        input.indexedAtMs
      ), this.db.prepare("DELETE FROM turns WHERE conversation_id = ?").run(input.conversationId), this.db.prepare("DELETE FROM planner_steps WHERE conversation_id = ?").run(input.conversationId), this.db.prepare("DELETE FROM tool_calls WHERE conversation_id = ?").run(input.conversationId), this.db.prepare("DELETE FROM model_error_signals WHERE conversation_id = ?").run(input.conversationId), input.modelUnavailableErrors && input.modelUnavailableErrors.length > 0) {
        let insertErrSignal = this.db.prepare(`
          INSERT INTO model_error_signals (conversation_id, model, error_ts_ms, reason)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(conversation_id, model) DO UPDATE SET
            error_ts_ms = CASE
              WHEN excluded.error_ts_ms >= model_error_signals.error_ts_ms
              THEN excluded.error_ts_ms
              ELSE model_error_signals.error_ts_ms
            END,
            reason = CASE
              WHEN excluded.error_ts_ms >= model_error_signals.error_ts_ms
              THEN excluded.reason
              ELSE model_error_signals.reason
            END
        `);
        for (let errSig of input.modelUnavailableErrors)
          insertErrSignal.run(
            input.conversationId,
            errSig.model.trim().toLowerCase(),
            errSig.tsMs,
            errSig.reason
          );
      }
      let insertTurn = this.db.prepare(`
        INSERT INTO turns (
          conversation_id, turn_index, prompt_preview, slash_command,
          started_at_ms, ended_at_ms, active_ms, model_ms, tool_wall_ms,
          user_idle_before_ms, input_tokens, cache_read_tokens, output_tokens
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (let t of input.turns)
        insertTurn.run(
          input.conversationId,
          t.turnIndex,
          t.promptPreview,
          t.slashCommand,
          t.startedAtMs,
          t.endedAtMs,
          t.activeMs,
          t.modelMs,
          t.toolWallMs,
          t.userIdleBeforeMs,
          t.inputTokens,
          t.cacheReadTokens,
          t.outputTokens
        );
      let insertPlanner = this.db.prepare(`
        INSERT INTO planner_steps (
          conversation_id, seq_index, step_index, turn_index, model, created_at_ms, completed_at_ms,
          model_duration_ms, input_tokens, cache_read_tokens, output_tokens, total_context_tokens,
          is_cache_miss, cache_miss_cause, thinking_chars, content_chars, tool_call_count,
          status, attributed_summary,
          live_context_tokens, context_limit_tokens, thinking_tokens, response_tokens,
          is_compaction, compacted_tokens
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      input.plannerSteps.forEach((s, seqIdx) => {
        insertPlanner.run(
          input.conversationId,
          seqIdx,
          s.stepIndex,
          s.turnIndex,
          s.model,
          s.createdAtMs,
          s.completedAtMs,
          s.modelDurationMs,
          s.inputTokens,
          s.cacheReadTokens,
          s.outputTokens,
          s.totalContextTokens,
          s.isCacheMiss ? 1 : 0,
          s.cacheMissCause,
          s.thinkingChars,
          s.contentChars,
          s.toolCallCount,
          s.status,
          s.attributedSummary,
          s.liveContextTokens ?? null,
          s.contextLimitTokens ?? null,
          s.thinkingTokens ?? null,
          s.responseTokens ?? null,
          s.isCompaction ? 1 : 0,
          s.compactedTokens ?? 0
        );
      });
      let insertTool = this.db.prepare(`
        INSERT INTO tool_calls (
          conversation_id, step_index, planner_step_index, turn_index, tool_call_id,
          tool_name, category, mcp_server, skill_name, skill_plugin, target_path,
          child_conversation_id, child_conversation_ids_json, started_at_ms, completed_at_ms, duration_ms,
          args_preview, result_bytes, est_result_tokens, attributed_input_tokens,
          compounded_cache_tokens, is_error, error_preview,
          exit_code, error_triage_json, agent_take
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (let tc of input.toolCalls) {
        let serializedLinks = tc.childLinks && tc.childLinks.length > 0 ? tc.childLinks : tc.childConversationId ? [{ conversationId: tc.childConversationId, role: null, typeName: null }] : [];
        insertTool.run(
          input.conversationId,
          tc.stepIndex,
          tc.plannerStepIndex,
          tc.turnIndex,
          tc.toolCallId,
          tc.toolName,
          tc.category,
          tc.mcpServer,
          tc.skillName,
          tc.skillPlugin,
          tc.targetPath,
          tc.childConversationId,
          JSON.stringify(serializedLinks),
          tc.startedAtMs,
          tc.completedAtMs,
          tc.durationMs,
          tc.argsPreview,
          tc.resultBytes,
          tc.estResultTokens,
          tc.attributedInputTokens,
          tc.compoundedCacheTokens,
          tc.isError ? 1 : 0,
          tc.errorPreview,
          tc.exitCode ?? null,
          tc.errorTriage ? JSON.stringify(tc.errorTriage) : null,
          tc.agentTake ?? null
        );
      }
      this.db.exec("COMMIT");
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
  }
  getConversationRecord(conversationId) {
    let row = this.db.prepare("SELECT * FROM conversations WHERE conversation_id = ?").get(conversationId);
    return row ? mapStoredConversationRow(row) : null;
  }
  getAllConversationRecords() {
    return this.db.prepare("SELECT * FROM conversations ORDER BY ended_at_ms DESC").all().map(mapStoredConversationRow);
  }
  getStepTokenActivity(sinceMs, hostId) {
    let hasSince = typeof sinceMs == "number" && Number.isFinite(sinceMs) && sinceMs > 0, hasHost = !!(hostId && hostId !== "all"), clauses = [], params = [];
    hasSince && (clauses.push(
      "(ps.created_at_ms >= ? OR (CASE WHEN c.ended_at_ms > 0 THEN c.ended_at_ms ELSE c.started_at_ms END) >= ?)"
    ), params.push(sinceMs, sinceMs)), hasHost && (clauses.push("c.host_id = ?"), params.push(hostId));
    let whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    return this.db.prepare(`
        SELECT
          ps.conversation_id,
          c.host_id,
          ps.created_at_ms,
          ps.input_tokens,
          ps.cache_read_tokens,
          ps.output_tokens
        FROM planner_steps ps
        INNER JOIN conversations c ON c.conversation_id = ps.conversation_id
        ${whereSql}
        ORDER BY ps.created_at_ms ASC
      `).all(...params).map((r) => ({
      conversationId: String(r.conversation_id),
      hostId: String(r.host_id || LOCAL_HOST_ID),
      createdAtMs: Number(r.created_at_ms ?? 0),
      inputTokens: Number(r.input_tokens ?? 0),
      cacheReadTokens: Number(r.cache_read_tokens ?? 0),
      outputTokens: Number(r.output_tokens ?? 0)
    }));
  }
  getTurnsForConversation(conversationId) {
    return this.db.prepare("SELECT * FROM turns WHERE conversation_id = ? ORDER BY turn_index ASC").all(conversationId).map((r) => {
      let inputTokens = Number(r.input_tokens), cacheReadTokens = Number(r.cache_read_tokens), denom = inputTokens + cacheReadTokens;
      return {
        turnIndex: Number(r.turn_index),
        promptPreview: String(r.prompt_preview),
        slashCommand: r.slash_command ? String(r.slash_command) : null,
        startedAtMs: Number(r.started_at_ms),
        endedAtMs: Number(r.ended_at_ms),
        activeMs: Number(r.active_ms),
        modelMs: Number(r.model_ms),
        toolWallMs: Number(r.tool_wall_ms),
        userIdleBeforeMs: Number(r.user_idle_before_ms),
        inputTokens,
        cacheReadTokens,
        outputTokens: Number(r.output_tokens),
        cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0
      };
    });
  }
  getPlannerStepsForConversation(conversationId) {
    return this.db.prepare("SELECT * FROM planner_steps WHERE conversation_id = ? ORDER BY seq_index ASC").all(conversationId).map((r) => {
      let inputTokens = Number(r.input_tokens), cacheReadTokens = Number(r.cache_read_tokens), denom = inputTokens + cacheReadTokens;
      return {
        stepIndex: Number(r.step_index),
        turnIndex: Number(r.turn_index),
        model: String(r.model),
        createdAtMs: Number(r.created_at_ms),
        completedAtMs: r.completed_at_ms !== null && r.completed_at_ms !== void 0 ? Number(r.completed_at_ms) : null,
        modelDurationMs: Number(r.model_duration_ms),
        inputTokens,
        cacheReadTokens,
        outputTokens: Number(r.output_tokens),
        totalContextTokens: Number(r.total_context_tokens),
        cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0,
        isCacheMiss: Number(r.is_cache_miss) === 1,
        cacheMissCause: r.cache_miss_cause ? String(r.cache_miss_cause) : null,
        thinkingChars: Number(r.thinking_chars),
        contentChars: Number(r.content_chars),
        toolCallCount: Number(r.tool_call_count),
        status: String(r.status),
        attributedSummary: String(r.attributed_summary ?? ""),
        liveContextTokens: r.live_context_tokens !== null && r.live_context_tokens !== void 0 ? Number(r.live_context_tokens) : null,
        contextLimitTokens: r.context_limit_tokens !== null && r.context_limit_tokens !== void 0 ? Number(r.context_limit_tokens) : null,
        thinkingTokens: r.thinking_tokens !== null && r.thinking_tokens !== void 0 ? Number(r.thinking_tokens) : null,
        responseTokens: r.response_tokens !== null && r.response_tokens !== void 0 ? Number(r.response_tokens) : null,
        isCompaction: Number(r.is_compaction ?? 0) === 1,
        compactedTokens: Number(r.compacted_tokens ?? 0)
      };
    });
  }
  getToolCallsForConversation(conversationId) {
    return this.db.prepare("SELECT * FROM tool_calls WHERE conversation_id = ? ORDER BY step_index ASC, id ASC").all(conversationId).map((r) => {
      let childConversationId = r.child_conversation_id ? String(r.child_conversation_id) : null, parsedLinks = safeJsonParse(
        r.child_conversation_ids_json,
        []
      ).filter((l) => l && typeof l.conversationId == "string" && l.conversationId.length > 0), childLinks = parsedLinks.length > 0 ? parsedLinks : childConversationId ? [{ conversationId: childConversationId, role: null, typeName: null }] : [], childConversationIds = childLinks.map((l) => l.conversationId);
      return {
        id: Number(r.id),
        stepIndex: Number(r.step_index),
        plannerStepIndex: Number(r.planner_step_index),
        turnIndex: Number(r.turn_index),
        toolCallId: r.tool_call_id ? String(r.tool_call_id) : null,
        toolName: String(r.tool_name),
        category: String(r.category),
        mcpServer: r.mcp_server ? String(r.mcp_server) : null,
        skillName: r.skill_name ? String(r.skill_name) : null,
        skillPlugin: r.skill_plugin ? String(r.skill_plugin) : null,
        targetPath: r.target_path ? String(r.target_path) : null,
        childConversationId,
        ...childConversationIds.length > 0 ? { childConversationIds } : {},
        ...childLinks.length > 0 ? { childLinks } : {},
        startedAtMs: r.started_at_ms !== null && r.started_at_ms !== void 0 ? Number(r.started_at_ms) : null,
        completedAtMs: r.completed_at_ms !== null && r.completed_at_ms !== void 0 ? Number(r.completed_at_ms) : null,
        durationMs: Number(r.duration_ms),
        argsPreview: String(r.args_preview ?? ""),
        resultBytes: Number(r.result_bytes),
        estResultTokens: Number(r.est_result_tokens),
        attributedInputTokens: Number(r.attributed_input_tokens),
        compoundedCacheTokens: Number(r.compounded_cache_tokens),
        isError: Number(r.is_error) === 1,
        errorPreview: r.error_preview ? String(r.error_preview) : null,
        exitCode: r.exit_code !== null && r.exit_code !== void 0 ? Number(r.exit_code) : null,
        errorTriage: parseErrorTriageJson(r.error_triage_json),
        agentTake: r.agent_take ? String(r.agent_take) : null
      };
    });
  }
  getSubagentLinkMap() {
    let rows = this.db.prepare(`
        SELECT tc.conversation_id, tc.child_conversation_id, tc.child_conversation_ids_json, tc.args_preview
        FROM tool_calls tc
        INNER JOIN conversations c ON c.conversation_id = tc.conversation_id
        WHERE c.host_id = ?
          AND (
            (tc.child_conversation_id IS NOT NULL AND tc.child_conversation_id != '')
            OR (tc.child_conversation_ids_json IS NOT NULL AND tc.child_conversation_ids_json != '' AND tc.child_conversation_ids_json != '[]')
          )
      `).all(LOCAL_HOST_ID), map = /* @__PURE__ */ new Map();
    for (let row of rows) {
      let parentId = String(row.conversation_id), preview = String(row.args_preview ?? ""), roleMatch = preview.match(/Role:\s*([^|]+)/i), typeMatch = preview.match(/Type:\s*([^|]+)/i), fallbackRole = roleMatch ? roleMatch[1].trim() : null, fallbackType = typeMatch ? typeMatch[1].trim() : null, parsedLinks = safeJsonParse(
        row.child_conversation_ids_json,
        []
      ), seenInRow = /* @__PURE__ */ new Set();
      for (let link of parsedLinks)
        !link || typeof link.conversationId != "string" || !link.conversationId || (seenInRow.add(link.conversationId), map.set(link.conversationId, {
          parentConversationId: parentId,
          role: link.role ?? fallbackRole,
          typeName: link.typeName ?? fallbackType
        }));
      let legacyChildId = row.child_conversation_id ? String(row.child_conversation_id) : "";
      legacyChildId && !seenInRow.has(legacyChildId) && map.set(legacyChildId, {
        parentConversationId: parentId,
        role: fallbackRole,
        typeName: fallbackType
      });
    }
    return map;
  }
  getModelAvailabilitySignals(hostId) {
    let signals = {}, latestGlobalActivityMs = 0, hasHost = !!(hostId && hostId !== "all"), includeHooks = !hasHost || hostId === LOCAL_HOST_ID, maxConvRow = hasHost ? this.db.prepare("SELECT MAX(ended_at_ms) AS max_ended FROM conversations WHERE host_id = ?").get(hostId) : this.db.prepare("SELECT MAX(ended_at_ms) AS max_ended FROM conversations").get();
    maxConvRow?.max_ended && Number.isFinite(Number(maxConvRow.max_ended)) && (latestGlobalActivityMs = Math.max(latestGlobalActivityMs, Number(maxConvRow.max_ended)));
    let seenRows = hasHost ? this.db.prepare(`
              SELECT LOWER(TRIM(ps.model)) AS model, MAX(ps.created_at_ms) AS last_seen_ms
              FROM planner_steps ps
              INNER JOIN conversations c ON c.conversation_id = ps.conversation_id
              WHERE c.host_id = ? AND ps.model IS NOT NULL AND TRIM(ps.model) != ''
              GROUP BY LOWER(TRIM(ps.model))
            `).all(hostId) : this.db.prepare(`
              SELECT LOWER(TRIM(model)) AS model, MAX(created_at_ms) AS last_seen_ms
              FROM planner_steps
              WHERE model IS NOT NULL AND TRIM(model) != ''
              GROUP BY LOWER(TRIM(model))
            `).all();
    for (let r of seenRows) {
      let model = String(r.model || "").trim().toLowerCase();
      if (!model || model === "unknown" || model === "auto") continue;
      let lastSeenAtMs = Number(r.last_seen_ms ?? 0);
      lastSeenAtMs > latestGlobalActivityMs && (latestGlobalActivityMs = lastSeenAtMs), signals[model] = {
        model,
        lastSeenAtMs,
        lastUnavailableErrorAtMs: null,
        lastUnavailableReason: null
      };
    }
    let mergeError = (modelRaw, errTsMs, reason) => {
      let model = modelRaw.trim().toLowerCase();
      if (!model || model === "unknown" || model === "auto") return;
      let existing = signals[model] ?? {
        model,
        lastSeenAtMs: 0,
        lastUnavailableErrorAtMs: null,
        lastUnavailableReason: null
      };
      (existing.lastUnavailableErrorAtMs === null || errTsMs >= existing.lastUnavailableErrorAtMs) && (existing.lastUnavailableErrorAtMs = errTsMs, existing.lastUnavailableReason = reason), signals[model] = existing;
    }, errRows = hasHost ? this.db.prepare(`
              SELECT LOWER(TRIM(mes.model)) AS model, mes.error_ts_ms, mes.reason
              FROM model_error_signals mes
              INNER JOIN conversations c ON c.conversation_id = mes.conversation_id
              WHERE c.host_id = ?
              ORDER BY mes.error_ts_ms DESC
            `).all(hostId) : this.db.prepare(
      "SELECT LOWER(TRIM(model)) AS model, error_ts_ms, reason FROM model_error_signals ORDER BY error_ts_ms DESC"
    ).all();
    for (let r of errRows)
      mergeError(String(r.model || ""), Number(r.error_ts_ms ?? 0), String(r.reason ?? ""));
    if (includeHooks) {
      let hookErrRows = this.db.prepare("SELECT ts_ms, error FROM hook_events WHERE error IS NOT NULL AND error != ''").all();
      for (let r of hookErrRows) {
        let extracted = extractUnavailableModelError(String(r.error || ""));
        extracted && mergeError(extracted.model, Number(r.ts_ms ?? 0), extracted.reason);
      }
    }
    return { signals, latestGlobalActivityMs };
  }
  syncSidebarTitles(titles) {
    if (titles.size === 0) return 0;
    let rows = this.db.prepare(
      "SELECT conversation_id, title, title_source, first_prompt_preview, parent_conversation_id FROM conversations WHERE host_id = ?"
    ).all(LOCAL_HOST_ID), updateStmt = this.db.prepare(`
      UPDATE conversations
      SET title = ?,
          title_source = 'sidebar',
          first_prompt_preview = COALESCE(first_prompt_preview, ?)
      WHERE conversation_id = ?
    `), updatedCount = 0;
    this.db.exec("BEGIN");
    try {
      for (let row of rows) {
        let convId = String(row.conversation_id ?? ""), parentId = row.parent_conversation_id ? String(row.parent_conversation_id) : "";
        if (!convId || parentId) continue;
        let entry = titles.get(convId);
        if (!entry || !entry.title) continue;
        let currentTitle = String(row.title ?? ""), currentSource = row.title_source === "sidebar" ? "sidebar" : "prompt", currentFirstPrompt = row.first_prompt_preview ? String(row.first_prompt_preview) : null, fallbackPrompt = !currentFirstPrompt && currentSource !== "sidebar" && currentTitle && currentTitle !== convId.slice(0, 8) ? currentTitle : null, titleChanged = currentTitle !== entry.title || currentSource !== "sidebar";
        (titleChanged || fallbackPrompt !== null && !currentFirstPrompt) && (updateStmt.run(entry.title, fallbackPrompt, convId), titleChanged && (updatedCount += 1));
      }
      this.db.exec("COMMIT");
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
    return updatedCount;
  }
  buildProjectIdPathMap(sidebarMeta) {
    let resolved = /* @__PURE__ */ new Map();
    if (sidebarMeta.size === 0) return resolved;
    let rows = this.db.prepare(
      "SELECT conversation_id, project_path, project_source FROM conversations WHERE host_id = ?"
    ).all(LOCAL_HOST_ID), votes = /* @__PURE__ */ new Map();
    for (let row of rows) {
      let convId = String(row.conversation_id ?? ""), projectPath = String(row.project_path ?? ""), projectSource = String(row.project_source ?? "");
      if (!convId || isVirtualProjectPath(projectPath)) continue;
      let projectId = sidebarMeta.get(convId)?.projectId?.trim();
      if (!projectId || isStandaloneProjectId(projectId)) continue;
      let weight = projectSource === "hook" || projectSource === "manual" ? 10 : projectSource === "summary_db" ? 8 : projectSource === "parent" ? 5 : projectSource === "inferred" ? 2 : 1, bucket = votes.get(projectId);
      bucket || (bucket = /* @__PURE__ */ new Map(), votes.set(projectId, bucket)), bucket.set(projectPath, (bucket.get(projectPath) ?? 0) + weight);
    }
    for (let [projectId, bucket] of votes.entries()) {
      let bestPath = null, bestScore = -1;
      for (let [p, score] of bucket.entries())
        (score > bestScore || score === bestScore && bestPath !== null && p.localeCompare(bestPath) < 0) && (bestScore = score, bestPath = p);
      bestPath && resolved.set(projectId, bestPath);
    }
    return resolved;
  }
  syncSidebarProjects(sidebarMeta) {
    if (sidebarMeta.size === 0) return 0;
    let projectIdToPath = this.buildProjectIdPathMap(sidebarMeta), rows = this.db.prepare(
      "SELECT conversation_id, project_path, project_source, parent_conversation_id FROM conversations WHERE host_id = ?"
    ).all(LOCAL_HOST_ID), state = /* @__PURE__ */ new Map();
    for (let row of rows) {
      let convId = String(row.conversation_id ?? "");
      convId && state.set(convId, {
        projectPath: String(row.project_path ?? UNASSIGNED_PROJECT_PATH),
        projectSource: String(row.project_source ?? "unassigned"),
        parentConversationId: row.parent_conversation_id ? String(row.parent_conversation_id) : null
      });
    }
    let updates = /* @__PURE__ */ new Map();
    for (let [convId, cur] of state.entries()) {
      if (cur.parentConversationId || cur.projectSource === "manual") continue;
      let projectId = sidebarMeta.get(convId)?.projectId?.trim();
      if (!projectId) continue;
      let nextPath = null, nextSource = null;
      if (isOutsideOfProjectId(projectId))
        cur.projectSource !== "hook" && cur.projectSource !== "summary_db" && (nextPath = CONVERSATIONS_PROJECT_PATH, nextSource = "standalone");
      else if (isDefaultCliProjectId(projectId))
        cur.projectSource === "unassigned" && (nextPath = CONVERSATIONS_PROJECT_PATH, nextSource = "standalone");
      else {
        let siblingPath = projectIdToPath.get(projectId);
        siblingPath && (cur.projectSource === "unassigned" || cur.projectSource === "standalone" || cur.projectSource === "sidebar" && cur.projectPath !== siblingPath) && (nextPath = siblingPath, nextSource = "sidebar");
      }
      nextPath && nextSource && (cur.projectPath !== nextPath || cur.projectSource !== nextSource) && (cur.projectPath = nextPath, cur.projectSource = nextSource, updates.set(convId, { projectPath: nextPath, projectSource: nextSource }));
    }
    for (let hop = 0; hop < 6; hop++) {
      let changedInHop = !1;
      for (let [convId, cur] of state.entries()) {
        if (!cur.parentConversationId || cur.projectSource === "manual") continue;
        let parent = state.get(cur.parentConversationId);
        !parent || parent.projectPath === UNASSIGNED_PROJECT_PATH || cur.projectPath !== parent.projectPath && (cur.projectPath = parent.projectPath, cur.projectSource = "parent", updates.set(convId, {
          projectPath: parent.projectPath,
          projectSource: "parent"
        }), changedInHop = !0);
      }
      if (!changedInHop) break;
    }
    if (updates.size === 0) return 0;
    let updateStmt = this.db.prepare(`
      UPDATE conversations
      SET project_path = ?,
          project_source = ?
      WHERE conversation_id = ?
    `);
    this.db.exec("BEGIN");
    try {
      for (let [convId, next] of updates.entries())
        updateStmt.run(next.projectPath, next.projectSource, convId);
      this.db.exec("COMMIT");
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
    return updates.size;
  }
  getRemoteHosts() {
    return this.db.prepare(
      `
        SELECT host_id, display_name, file_size, last_synced_at_ms, conversation_count, last_error
        FROM remote_hosts
        ORDER BY last_synced_at_ms DESC, host_id ASC
      `
    ).all().map((r) => ({
      hostId: String(r.host_id),
      displayName: String(r.display_name || r.host_id),
      lastSyncedAtMs: Number(r.last_synced_at_ms ?? 0),
      fileSize: Number(r.file_size ?? 0),
      conversationCount: Number(r.conversation_count ?? 0),
      lastError: r.last_error ? String(r.last_error) : null
    }));
  }
  getRemoteHostMeta(hostId) {
    let row = this.db.prepare("SELECT * FROM remote_hosts WHERE host_id = ?").get(hostId);
    return row ? {
      hostId: String(row.host_id),
      displayName: String(row.display_name || row.host_id),
      sourceFile: String(row.source_file || ""),
      fileSize: Number(row.file_size ?? 0),
      fileMtimeMs: Number(row.file_mtime_ms ?? 0),
      lastSyncedAtMs: Number(row.last_synced_at_ms ?? 0),
      conversationCount: Number(row.conversation_count ?? 0),
      lastError: row.last_error ? String(row.last_error) : null
    } : null;
  }
  upsertRemoteHost(meta) {
    this.db.prepare(
      `
        INSERT INTO remote_hosts (
          host_id, display_name, source_file, file_size, file_mtime_ms,
          last_synced_at_ms, conversation_count, last_error
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(host_id) DO UPDATE SET
          display_name = excluded.display_name,
          source_file = excluded.source_file,
          file_size = excluded.file_size,
          file_mtime_ms = excluded.file_mtime_ms,
          last_synced_at_ms = excluded.last_synced_at_ms,
          conversation_count = excluded.conversation_count,
          last_error = excluded.last_error
      `
    ).run(
      meta.hostId,
      meta.displayName,
      meta.sourceFile,
      meta.fileSize,
      meta.fileMtimeMs,
      meta.lastSyncedAtMs,
      meta.conversationCount,
      meta.lastError
    );
  }
  deleteRemoteHost(hostId) {
    if (!hostId || hostId === LOCAL_HOST_ID)
      throw new Error("Refusing to delete local host conversations.");
    this.db.exec("BEGIN");
    try {
      let res = this.db.prepare("DELETE FROM conversations WHERE host_id = ?").run(hostId);
      return this.db.prepare("DELETE FROM remote_hosts WHERE host_id = ?").run(hostId), this.db.exec("COMMIT"), { deletedConversations: Number(res.changes ?? 0) };
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
  }
  getConversationIdsForHost(hostId) {
    return this.db.prepare("SELECT conversation_id FROM conversations WHERE host_id = ?").all(hostId).map((r) => String(r.conversation_id));
  }
  deleteConversationsByIds(ids) {
    if (ids.length === 0) return 0;
    let stmt = this.db.prepare(
      "DELETE FROM conversations WHERE conversation_id = ?"
    ), deleted = 0;
    this.db.exec("BEGIN");
    try {
      for (let id of ids) {
        let res = stmt.run(id);
        deleted += Number(res.changes ?? 0);
      }
      return this.db.exec("COMMIT"), deleted;
    } catch (err) {
      throw this.db.exec("ROLLBACK"), err;
    }
  }
};
function mapStoredConversationRow(r) {
  return {
    conversationId: String(r.conversation_id),
    hostId: typeof r.host_id == "string" && r.host_id.trim() ? r.host_id.trim() : LOCAL_HOST_ID,
    remoteProjectName: typeof r.project_name == "string" && r.project_name.trim() ? r.project_name.trim() : null,
    title: String(r.title),
    titleSource: r.title_source === "sidebar" ? "sidebar" : "prompt",
    firstPromptPreview: r.first_prompt_preview ? String(r.first_prompt_preview) : null,
    surface: String(r.surface),
    transcriptPath: String(r.transcript_path),
    projectPath: String(r.project_path),
    projectSource: String(r.project_source),
    parentConversationId: r.parent_conversation_id ? String(r.parent_conversation_id) : null,
    subagentRole: r.subagent_role ? String(r.subagent_role) : null,
    subagentType: r.subagent_type ? String(r.subagent_type) : null,
    swarmRole: r.swarm_role === "coordinator" || r.swarm_role === "worker" ? r.swarm_role : null,
    swarmTitle: r.swarm_title ? String(r.swarm_title) : null,
    swarmTasks: safeJsonParse(r.swarm_tasks_json, {}),
    startedAtMs: Number(r.started_at_ms),
    endedAtMs: Number(r.ended_at_ms),
    terminationReason: r.termination_reason ? String(r.termination_reason) : null,
    models: safeJsonParse(r.models_json, []),
    slashCommands: safeJsonParse(r.slash_commands_json, []),
    skillsUsed: safeJsonParse(r.skills_used_json, []),
    hasLiveHooks: Number(r.has_live_hooks) === 1,
    hasTokenTelemetry: r.has_token_telemetry === void 0 || r.has_token_telemetry === null ? !0 : Number(r.has_token_telemetry) === 1,
    inputTokens: Number(r.input_tokens),
    cacheReadTokens: Number(r.cache_read_tokens),
    outputTokens: Number(r.output_tokens),
    peakContextTokens: Number(r.peak_context_tokens),
    telemetrySource: r.telemetry_source === "db_only" ? "db_only" : "transcript",
    contextLimitTokens: r.context_limit_tokens !== null && r.context_limit_tokens !== void 0 ? Number(r.context_limit_tokens) : null,
    peakLiveContextTokens: Number(r.peak_live_context_tokens ?? 0),
    peakFillRatio: Number(r.peak_fill_ratio ?? 0),
    thinkingTokens: r.thinking_tokens !== null && r.thinking_tokens !== void 0 ? Number(r.thinking_tokens) : null,
    responseTokens: r.response_tokens !== null && r.response_tokens !== void 0 ? Number(r.response_tokens) : null,
    compactionCount: Number(r.compaction_count ?? 0),
    runStatus: r.run_status === "running" || r.run_status === "killed" ? r.run_status : "idle",
    lifecycleStatus: r.lifecycle_status === "archived" || r.lifecycle_status === "deleted" ? r.lifecycle_status : "active",
    dbMtimeMs: Number(r.db_mtime_ms ?? 0),
    dbWalSize: Number(r.db_wal_size ?? 0),
    activeMs: Number(r.active_ms),
    modelMs: Number(r.model_ms),
    toolWallMs: Number(r.tool_wall_ms),
    toolSumMs: Number(r.tool_sum_ms),
    userIdleMs: Number(r.user_idle_ms),
    wallClockMs: Number(r.wall_clock_ms),
    errorCount: Number(r.error_count),
    diagnostics: safeJsonParse(r.diagnostics_json, []),
    filesTouched: safeJsonParse(r.files_touched_json, []),
    indexedAtMs: Number(r.indexed_at_ms)
  };
}
function safeJsonParse(value, fallback) {
  if (typeof value != "string" || !value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

// src/server/scanner.ts
import fs7 from "node:fs";
import os3 from "node:os";
import path5 from "node:path";

// src/server/hookIngestor.ts
import crypto from "node:crypto";
import fs6 from "node:fs";
var DEFAULT_MAX_CHUNK_BYTES = 16 * 1024 * 1024;
function ingestHookEvents(db, eventsPath, options = {}) {
  if (!fs6.existsSync(eventsPath))
    return { ingestedCount: 0, touchedConversationIds: [] };
  if (process.platform !== "win32")
    try {
      fs6.chmodSync(eventsPath, 384);
    } catch {
    }
  let stat = fs6.statSync(eventsPath);
  if (stat.size === 0)
    return { ingestedCount: 0, touchedConversationIds: [] };
  let startOffset = db.getIndexedFile(eventsPath)?.lastOffset ?? 0;
  if (startOffset > stat.size && (startOffset = 0), startOffset === stat.size)
    return { ingestedCount: 0, touchedConversationIds: [] };
  let maxChunkBytes = Math.max(
    64,
    options.maxChunkBytes ?? DEFAULT_MAX_CHUNK_BYTES
  ), hardCapBytes = 64 * 1024 * 1024, windowBytes = Math.min(stat.size - startOffset, maxChunkBytes), fd = fs6.openSync(eventsPath, "r"), chunkBuf = Buffer.alloc(0), lastNewlineIdx = -1;
  try {
    for (; ; ) {
      let buf = Buffer.alloc(windowBytes), bytesRead = fs6.readSync(fd, buf, 0, windowBytes, startOffset);
      if (bytesRead <= 0)
        return { ingestedCount: 0, touchedConversationIds: [] };
      if (chunkBuf = buf.subarray(0, bytesRead), lastNewlineIdx = chunkBuf.lastIndexOf(10), lastNewlineIdx >= 0 || startOffset + bytesRead >= stat.size || windowBytes >= hardCapBytes)
        break;
      windowBytes = Math.min(stat.size - startOffset, windowBytes * 2, hardCapBytes);
    }
  } finally {
    fs6.closeSync(fd);
  }
  if (lastNewlineIdx < 0)
    return { ingestedCount: 0, touchedConversationIds: [] };
  let completeBuf = chunkBuf.subarray(0, lastNewlineIdx + 1), newOffset = startOffset + lastNewlineIdx + 1, text = completeBuf.toString("utf8"), toInsert = [], touched = /* @__PURE__ */ new Set(), lines2 = text.split(`
`);
  for (let i = 0; i < lines2.length; i++) {
    let line = lines2[i].trim();
    if (!line) continue;
    let raw;
    try {
      raw = JSON.parse(line);
    } catch {
      continue;
    }
    let conversationId = typeof raw.conversationId == "string" ? raw.conversationId.trim() : "", hookEventName = typeof raw.hookEventName == "string" ? raw.hookEventName.trim() : "";
    if (!conversationId || !hookEventName) continue;
    touched.add(conversationId);
    let workspacePaths = Array.isArray(raw.workspacePaths) ? raw.workspacePaths.filter((p) => typeof p == "string" && p.trim().length > 0) : [], toolCall = raw.toolCall && typeof raw.toolCall == "object" ? raw.toolCall : null, dedupKey = crypto.createHash("sha1").update(`${startOffset}:${i}:${line}`).digest("hex");
    toInsert.push({
      tsMs: typeof raw.tsMs == "number" ? raw.tsMs : Date.now(),
      hookEventName,
      conversationId,
      workspacePaths,
      transcriptPath: typeof raw.transcriptPath == "string" ? raw.transcriptPath : null,
      modelName: typeof raw.modelName == "string" ? raw.modelName : null,
      cwd: typeof raw.cwd == "string" ? raw.cwd : null,
      stepIdx: typeof raw.stepIdx == "number" ? raw.stepIdx : null,
      invocationNum: typeof raw.invocationNum == "number" ? raw.invocationNum : null,
      terminationReason: typeof raw.terminationReason == "string" ? raw.terminationReason : null,
      error: typeof raw.error == "string" ? sanitizePreviewText(raw.error, 300) : null,
      lastUserInput: typeof raw.lastUserInput == "string" ? sanitizePreviewText(raw.lastUserInput, 500) : null,
      toolCallId: toolCall && typeof toolCall.id == "string" ? toolCall.id : null,
      toolName: toolCall && typeof toolCall.name == "string" ? toolCall.name : null,
      argBytes: toolCall && typeof toolCall.argBytes == "number" ? toolCall.argBytes : null,
      dedupKey
    });
  }
  return db.insertHookEvents(toInsert), db.upsertIndexedFile({
    path: eventsPath,
    fileSize: stat.size,
    mtimeMs: stat.mtimeMs,
    lastOffset: newOffset,
    updatedAtMs: Date.now()
  }), {
    ingestedCount: toInsert.length,
    touchedConversationIds: Array.from(touched)
  };
}

// src/server/scanner.ts
var EMPTY_COMPANION_DB_SIG = {
  dbPath: "",
  exists: !1,
  dbMtimeMs: 0,
  walSize: 0,
  walMtimeMs: 0
}, IGNORED_PATH_PREFIXES = [
  "/tmp/",
  "/private/tmp/",
  "/var/",
  "/usr/",
  "/bin/",
  "/sbin/",
  "/opt/",
  "/System/",
  "/Library/",
  "/dev/",
  "/etc/"
], PROJECT_MARKERS = [
  ".git",
  "package.json",
  "pyproject.toml",
  "Cargo.toml",
  "go.mod",
  "pom.xml"
];
function defaultBrainRoots() {
  let home = os3.homedir();
  return [
    { surface: "antigravity", dir: path5.join(home, ".gemini", "antigravity", "brain") },
    { surface: "cli", dir: path5.join(home, ".gemini", "antigravity-cli", "brain") },
    { surface: "ide", dir: path5.join(home, ".gemini", "antigravity-ide", "brain") }
  ];
}
function inferSurfaceFromPath(filePath) {
  let norm = filePath.replace(/\\/g, "/");
  return norm.includes("/antigravity-cli/") ? "cli" : norm.includes("/antigravity-ide/") ? "ide" : norm.includes("/antigravity/") ? "antigravity" : "unknown";
}
function isIgnoredSystemPath(p, homeOverride) {
  if (!p || isUnsafeRemotePath(p)) return !0;
  let norm = p.replace(/\\/g, "/"), lower = norm.toLowerCase(), homeLower = (homeOverride || os3.homedir()).replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase(), geminiLower = `${homeLower}/.gemini`;
  if (lower === geminiLower || lower.startsWith(`${geminiLower}/`) || norm === "/tmp" || lower === homeLower) return !0;
  let tmpDirNorm = os3.tmpdir().replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
  return tmpDirNorm && (lower === tmpDirNorm || lower.startsWith(`${tmpDirNorm}/`)) || /^[a-z]:\/(?:windows|program files|program files \(x86\)|programdata|perflogs|\$recycle\.bin)(?:\/|$)/i.test(
    norm
  ) || lower.includes("/appdata/local/temp/") || lower.endsWith("/appdata/local/temp") ? !0 : IGNORED_PATH_PREFIXES.some((prefix) => norm.startsWith(prefix));
}
var UUID_EXACT_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function resolveWorktreeMainRoot(repoDir, options = {}) {
  if (!repoDir || isUnsafeRemotePath(repoDir) || !(!!options.readFileFn || !options.existsFn && !options.isFileFn)) return repoDir;
  let isFileFn = options.isFileFn ?? ((p) => {
    try {
      return fs7.existsSync(p) && fs7.statSync(p).isFile();
    } catch {
      return !1;
    }
  }), readFileFn = options.readFileFn ?? ((p) => {
    try {
      return fs7.existsSync(p) && fs7.statSync(p).isFile() ? fs7.readFileSync(p, "utf8") : null;
    } catch {
      return null;
    }
  }), dotGit = pathJoin(repoDir, ".git");
  if (!isFileFn(dotGit)) return repoDir;
  let pointer = readFileFn(dotGit);
  if (!pointer) return repoDir;
  let gitDirMatch = pointer.match(/^gitdir:\s*(.+)$/im);
  if (!gitDirMatch || !gitDirMatch[1].trim()) return repoDir;
  let rawTarget = gitDirMatch[1].trim();
  if (isUnsafeRemotePath(rawTarget)) return repoDir;
  let resolveLocal = (baseDir, relTarget) => isAbsoluteLocalPath(relTarget) ? relTarget : isWindowsPath(baseDir) ? path5.win32.resolve(baseDir, relTarget) : path5.posix.resolve(baseDir, relTarget), resolvedGitDir = resolveLocal(repoDir, rawTarget);
  if (isUnsafeRemotePath(resolvedGitDir)) return repoDir;
  let commonDirText = readFileFn(pathJoin(resolvedGitDir, "commondir"));
  if (commonDirText && commonDirText.trim()) {
    let commonRaw = commonDirText.trim();
    if (isUnsafeRemotePath(commonRaw)) return repoDir;
    let commonDir = resolveLocal(resolvedGitDir, commonRaw);
    if (isUnsafeRemotePath(commonDir)) return repoDir;
    let cleanedCommon = commonDir.replace(/[\\/]+$/, "");
    if (pathBaseName(cleanedCommon).toLowerCase() === ".git") {
      let parent = pathDirName(cleanedCommon);
      if (parent && parent !== "." && !isUnsafeRemotePath(parent)) return parent;
    }
  }
  let wtMatch = resolvedGitDir.replace(/[\\/]+$/, "").match(/^(.+)[\\/]\.git[\\/]worktrees[\\/][^\\/]+$/i);
  return wtMatch && wtMatch[1] && !isUnsafeRemotePath(wtMatch[1]) ? wtMatch[1] : repoDir;
}
function findProjectRootForPath(rawCandidatePath, options = {}) {
  if (!rawCandidatePath || isUnsafeRemotePath(rawCandidatePath)) return null;
  let candidatePath = unwrapFileUri(rawCandidatePath);
  if (!candidatePath || isUnsafeRemotePath(candidatePath) || !isAbsoluteLocalPath(candidatePath))
    return null;
  let home = options.homeDir ?? os3.homedir();
  if (isIgnoredSystemPath(candidatePath, home)) return null;
  let existsFn = options.existsFn ?? ((p) => fs7.existsSync(p)), isFileFn = options.isFileFn ?? ((p) => {
    try {
      return fs7.existsSync(p) && fs7.statSync(p).isFile();
    } catch {
      return !1;
    }
  }), winMode = isWindowsPath(candidatePath), samePath = (a, b) => {
    let na = a.replace(/[\\/]+$/, ""), nb = b.replace(/[\\/]+$/, "");
    return winMode ? na.toLowerCase() === nb.toLowerCase() : na === nb;
  }, dir = candidatePath;
  try {
    isFileFn(candidatePath) ? dir = pathDirName(candidatePath) : !existsFn(candidatePath) && pathExtName(candidatePath) && (dir = pathDirName(candidatePath));
  } catch {
    dir = pathDirName(candidatePath);
  }
  let fallbackCandidate = null;
  for (let depth = 0; depth < 12 && !(!dir || dir === "/" || /^[a-zA-Z]:[\\/]?$/.test(dir) || samePath(dir, home)); depth++) {
    for (let marker of PROJECT_MARKERS)
      try {
        if (existsFn(pathJoin(dir, marker))) {
          if (marker === ".git") return resolveWorktreeMainRoot(dir, options);
          fallbackCandidate || (fallbackCandidate = dir);
        }
      } catch {
      }
    let parent = pathDirName(dir);
    if (parent === dir || parent === ".") break;
    dir = parent;
  }
  if (fallbackCandidate) return fallbackCandidate;
  let normHome = home.replace(/\\/g, "/").replace(/\/+$/, ""), normCand = candidatePath.replace(/\\/g, "/");
  if (winMode ? normCand.toLowerCase().startsWith(`${normHome.toLowerCase()}/`) : normCand.startsWith(`${normHome}/`)) {
    let segs = normCand.slice(normHome.length + 1).split("/").filter(Boolean);
    if (segs.length >= 2 && ["git", "projects", "Projects", "src", "workspace", "workspaces", "code", "dev", "repos"].includes(
      segs[0]
    ))
      return pathJoin(pathJoin(home, segs[0]), segs[1]);
  }
  return null;
}
function detectRemoteHomeDir(candidatePaths, explicitHome) {
  let trimmed = explicitHome?.trim();
  if (trimmed) return trimmed.replace(/[\\/]+$/, "");
  for (let p of candidatePaths) {
    let norm = (p || "").replace(/\\/g, "/"), m = /^(\/(?:home|Users)\/[^/]+)(?:\/|$)/.exec(norm);
    if (m) return m[1];
  }
  return "/home/user";
}
function inferProjectFromPaths(candidatePaths, options) {
  let isRemoteMirror = !!options?.isRemoteMirror, remoteHome = isRemoteMirror ? detectRemoteHomeDir(candidatePaths, options?.remoteHomeDir) : void 0, votes = /* @__PURE__ */ new Map();
  for (let p of candidatePaths) {
    if (!p || isUnsafeRemotePath(p)) continue;
    let root = isRemoteMirror ? findProjectRootForPath(p, {
      existsFn: () => !1,
      isFileFn: () => !1,
      readFileFn: () => null,
      homeDir: remoteHome
    }) : findProjectRootForPath(p);
    if (!root || isUnsafeRemotePath(root)) continue;
    let hasGit = isRemoteMirror ? !1 : fs7.existsSync(path5.join(root, ".git"));
    votes.set(root, (votes.get(root) ?? 0) + (hasGit ? 3 : 1));
  }
  if (votes.size === 0) return null;
  let bestRoot = null, bestScore = -1;
  for (let [root, score] of votes.entries())
    score > bestScore && (bestScore = score, bestRoot = root);
  return bestRoot;
}
function getSwarmMetaMtimeMs(convDir) {
  let swarmDir = path5.join(convDir, ".system_generated", "swarm");
  try {
    if (!fs7.existsSync(swarmDir) || !fs7.statSync(swarmDir).isDirectory()) return 0;
    let maxMtime = 0;
    for (let entry of fs7.readdirSync(swarmDir, { withFileTypes: !0 })) {
      if (!entry.isFile() || !/\.(?:json|jsonl)$/i.test(entry.name)) continue;
      let st = fs7.statSync(path5.join(swarmDir, entry.name));
      st.mtimeMs > maxMtime && (maxMtime = st.mtimeMs);
    }
    return maxMtime;
  } catch {
    return 0;
  }
}
function collectRosterLinksFromObject(node, selfConversationId, out, depth = 0) {
  if (!node || typeof node != "object" || depth > 6) return;
  if (Array.isArray(node)) {
    for (let item of node)
      collectRosterLinksFromObject(item, selfConversationId, out, depth + 1);
    return;
  }
  let obj = node, idCand = obj.conversationId ?? obj.conversation_id ?? obj.convId ?? obj.conv_id ?? obj.id;
  if (typeof idCand == "string" && UUID_EXACT_RE.test(idCand.trim()) && idCand.trim() !== selfConversationId) {
    let cid = idCand.trim(), roleCand = typeof obj.name == "string" && obj.name.trim() ? obj.name.trim() : typeof obj.role == "string" && obj.role.trim() ? obj.role.trim() : typeof obj.worker == "string" && obj.worker.trim() ? obj.worker.trim() : typeof obj.roster_name == "string" && obj.roster_name.trim() ? obj.roster_name.trim() : null;
    (!out.has(cid) || roleCand && !out.get(cid).role) && out.set(cid, {
      conversationId: cid,
      role: roleCand ? sanitizePreviewText(roleCand, 40) : null,
      typeName: "swarm"
    });
  }
  for (let val of Object.values(obj))
    val && typeof val == "object" && collectRosterLinksFromObject(val, selfConversationId, out, depth + 1);
}
function readSwarmDirMetadata(convDir, selfConversationId) {
  if (!convDir) return null;
  let swarmDir = path5.join(convDir, ".system_generated", "swarm");
  try {
    if (!fs7.existsSync(swarmDir) || !fs7.statSync(swarmDir).isDirectory())
      return null;
  } catch {
    return null;
  }
  let hasPlan = !1, planTitle = null, tasks = {}, rosterMap = /* @__PURE__ */ new Map(), latestMtimeMs = 0, entries;
  try {
    entries = fs7.readdirSync(swarmDir, { withFileTypes: !0 });
  } catch {
    return null;
  }
  let MAX_META_BYTES = 1024 * 1024, extraFilesScanned = 0;
  for (let entry of entries) {
    if (!entry.isFile()) continue;
    let fullPath = path5.join(swarmDir, entry.name), st;
    try {
      st = fs7.statSync(fullPath);
    } catch {
      continue;
    }
    if (st.mtimeMs > latestMtimeMs && (latestMtimeMs = st.mtimeMs), !(st.size === 0 || st.size > MAX_META_BYTES)) {
      if (entry.name.toLowerCase() === "plan.json") {
        try {
          let parsed = JSON.parse(fs7.readFileSync(fullPath, "utf8"));
          if (hasPlan = !0, typeof parsed?.goal?.title == "string" && parsed.goal.title.trim() && (planTitle = sanitizePreviewText(parsed.goal.title.trim(), 80)), parsed?.tasks && typeof parsed.tasks == "object" && !Array.isArray(parsed.tasks))
            for (let [workerKey, desc] of Object.entries(parsed.tasks))
              typeof desc == "string" && desc.trim() && (tasks[workerKey] = sanitizePreviewText(desc.trim(), 120));
        } catch {
        }
        continue;
      }
      if (!(!/\.(?:json|jsonl)$/i.test(entry.name) || extraFilesScanned >= 8)) {
        extraFilesScanned += 1;
        try {
          let text = fs7.readFileSync(fullPath, "utf8");
          if (entry.name.toLowerCase().endsWith(".jsonl"))
            for (let line of text.split(/\r?\n/)) {
              let trimmed = line.trim();
              if (trimmed)
                try {
                  collectRosterLinksFromObject(
                    JSON.parse(trimmed),
                    selfConversationId,
                    rosterMap
                  );
                } catch {
                }
            }
          else
            collectRosterLinksFromObject(
              JSON.parse(text),
              selfConversationId,
              rosterMap
            );
        } catch {
        }
      }
    }
  }
  return {
    hasPlan,
    planTitle,
    tasks,
    rosterLinks: Array.from(rosterMap.values()),
    latestMtimeMs
  };
}
function inferConvDirFromTranscriptPath(transcriptPath) {
  let idx = transcriptPath.replace(/\\/g, "/").lastIndexOf("/.system_generated/logs/");
  return idx > 0 ? transcriptPath.slice(0, idx) : path5.dirname(transcriptPath);
}
function discoverTranscripts(roots, db) {
  let byConv = /* @__PURE__ */ new Map();
  for (let root of roots) {
    if (!fs7.existsSync(root.dir)) continue;
    let entries;
    try {
      entries = fs7.readdirSync(root.dir, { withFileTypes: !0 });
    } catch {
      continue;
    }
    for (let entry of entries) {
      if (!entry.isDirectory()) continue;
      let convId = entry.name, convDir = path5.join(root.dir, convId), candidates = [
        path5.join(convDir, ".system_generated", "logs", "transcript_full.jsonl"),
        path5.join(convDir, ".system_generated", "logs", "transcript.jsonl"),
        path5.join(convDir, "transcript_full.jsonl"),
        path5.join(convDir, "transcript.jsonl")
      ];
      for (let candidate of candidates)
        try {
          if (!fs7.existsSync(candidate)) continue;
          let st = fs7.statSync(candidate);
          if (!st.isFile() || st.size === 0) continue;
          byConv.has(convId) || byConv.set(convId, {
            conversationId: convId,
            transcriptPath: candidate,
            convDir,
            surface: root.surface,
            size: st.size,
            mtimeMs: st.mtimeMs,
            swarmMetaMtimeMs: getSwarmMetaMtimeMs(convDir)
          });
          break;
        } catch {
        }
    }
  }
  for (let hk of db.getHookTranscriptPaths()) {
    if (byConv.has(hk.conversationId) || !hk.transcriptPath || isUnsafeRemotePath(hk.transcriptPath)) continue;
    let candidate = hk.transcriptPath;
    if (/[\\/]transcript\.jsonl$/i.test(candidate)) {
      let sep = candidate.endsWith("\\transcript.jsonl") ? "\\" : "/", fullVariant = candidate.slice(0, -16) + "transcript_full.jsonl";
      sep && fs7.existsSync(fullVariant) && (candidate = fullVariant);
    }
    try {
      if (!fs7.existsSync(candidate)) continue;
      let st = fs7.statSync(candidate);
      if (!st.isFile() || st.size === 0) continue;
      let convDir = inferConvDirFromTranscriptPath(candidate);
      byConv.set(hk.conversationId, {
        conversationId: hk.conversationId,
        transcriptPath: candidate,
        convDir,
        surface: inferSurfaceFromPath(candidate),
        size: st.size,
        mtimeMs: st.mtimeMs,
        swarmMetaMtimeMs: convDir ? getSwarmMetaMtimeMs(convDir) : 0
      });
    } catch {
    }
  }
  return Array.from(byConv.values());
}
function deriveAntigravityRoots(brainRoots, options) {
  let roots = [], seenKeys = /* @__PURE__ */ new Set(), normalizeWorkspacePath = options?.isRemoteMirror ? (p) => p : (p) => resolveWorktreeMainRoot(p);
  for (let root of brainRoots) {
    let cleanDir = root.dir.replace(/[\\/]+$/, "");
    if (path5.basename(cleanDir) !== "brain") continue;
    let rootDir = path5.dirname(cleanDir), dedupKey = path5.resolve(rootDir);
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);
    let res = readConversationSummariesWithStatus(rootDir, normalizeWorkspacePath), annRes = readConversationAnnotations(rootDir);
    roots.push({
      surface: root.surface,
      rootDir,
      brainDirExists: fs7.existsSync(cleanDir),
      summaries: res.summaries,
      summariesDbExists: res.dbExists,
      summariesReadable: res.dbReadable,
      archivedById: annRes.archivedById
    });
  }
  return roots;
}
function findInRoots(roots, preferredSurface, lookup) {
  if (preferredSurface && preferredSurface !== "unknown")
    for (let root of roots) {
      if (root.surface !== preferredSurface) continue;
      let hit = lookup(root);
      if (hit !== null) return hit;
    }
  for (let root of roots) {
    let hit = lookup(root);
    if (hit !== null) return hit;
  }
  return null;
}
function findSummaryRecord(roots, conversationId, preferredSurface) {
  return findInRoots(
    roots,
    preferredSurface,
    (root) => root.summaries.get(conversationId) ?? null
  );
}
function getCompanionDbSigForConversation(roots, conversationId, preferredSurface) {
  return findInRoots(roots, preferredSurface, (root) => {
    let candidate = path5.join(root.rootDir, "conversations", `${conversationId}.db`);
    return fs7.existsSync(candidate) ? getCompanionDbSignature(candidate) : null;
  }) ?? EMPTY_COMPANION_DB_SIG;
}
function isCompanionDbUnchanged(sig, existingConv) {
  return sig.exists ? existingConv ? Math.abs(existingConv.dbMtimeMs - sig.dbMtimeMs) < 1 && existingConv.dbWalSize === sig.walSize : !1 : !0;
}
function canSkipByCommonSignals(db, conversationId, existingConv, companionSig, touchedByHooks, needsEnrichmentBackfill) {
  if (!existingConv || needsEnrichmentBackfill || !isCompanionDbUnchanged(companionSig, existingConv)) return !1;
  let latestHookTs = db.getLatestHookTsForConversation(conversationId);
  if (!(!touchedByHooks.has(conversationId) && latestHookTs <= existingConv.indexedAtMs)) return !1;
  let override = db.getProjectOverride(conversationId);
  return !override || override.updatedAtMs <= existingConv.indexedAtMs;
}
function isSurfaceSummaryAuthoritative(roots, surface) {
  if (surface !== "unknown") {
    let matching = roots.filter((r) => r.surface === surface);
    return matching.length > 0 && matching.every((r) => r.summariesReadable);
  }
  return roots.some((r) => r.summariesReadable) && roots.every((r) => !r.summariesDbExists || r.summariesReadable);
}
function isSurfaceDeletionAuthoritative(roots, surface) {
  if (surface !== "unknown") {
    let matching = roots.filter((r) => r.surface === surface);
    return matching.length > 0 && matching.every((r) => r.summariesReadable && r.brainDirExists);
  }
  return roots.some((r) => r.summariesReadable && r.brainDirExists) && roots.every(
    (r) => !r.summariesDbExists || r.summariesReadable && r.brainDirExists
  );
}
function resolveArchivedFlag(conversationId, preferredSurface, roots, sidebarTitles) {
  let sidebar = sidebarTitles.get(conversationId);
  return sidebar && typeof sidebar.archived == "boolean" ? sidebar.archived : findInRoots(
    roots,
    preferredSurface,
    (root) => root.archivedById.has(conversationId) ? root.archivedById.get(conversationId) : null
  ) ?? !1;
}
function reconcileLocalLifecycleStatuses(db, roots, sidebarTitles, discoveredOnDiskIds) {
  let updated = 0;
  for (let row of db.getLocalLifecycleSnapshot())
    if (discoveredOnDiskIds.has(row.conversationId) || findSummaryRecord(roots, row.conversationId, row.surface) !== null || sidebarTitles.has(row.conversationId)) {
      let target = resolveArchivedFlag(
        row.conversationId,
        row.surface,
        roots,
        sidebarTitles
      ) ? "archived" : "active";
      target !== row.lifecycleStatus && (db.updateConversationLifecycleStatus(row.conversationId, target), updated += 1);
    } else isSurfaceDeletionAuthoritative(roots, row.surface) && row.lifecycleStatus !== "deleted" && (db.updateConversationLifecycleStatus(row.conversationId, "deleted"), updated += 1);
  return updated;
}
function maybeSyncSkippedRunStatus(db, conversationId, existingConv, summaryRecord, roots) {
  return existingConv.hostId !== LOCAL_HOST_ID ? !1 : summaryRecord ? existingConv.runStatus !== summaryRecord.runStatus ? (db.updateConversationRunStatus(conversationId, summaryRecord.runStatus), !0) : !1 : existingConv.runStatus === "running" && isSurfaceSummaryAuthoritative(roots, existingConv.surface) ? (db.updateConversationRunStatus(conversationId, "idle"), !0) : !1;
}
function reconcileStaleRunningConversations(db, roots) {
  let updated = 0;
  for (let row of db.getLocalRunningConversations()) {
    let summaryRecord = findSummaryRecord(roots, row.conversationId, row.surface);
    summaryRecord ? summaryRecord.runStatus !== "running" && (db.updateConversationRunStatus(row.conversationId, summaryRecord.runStatus), updated += 1) : isSurfaceSummaryAuthoritative(roots, row.surface) && (db.updateConversationRunStatus(row.conversationId, "idle"), updated += 1);
  }
  return updated;
}
function mergeSummarySubagentLinks(roots, subagentLinks) {
  for (let root of roots)
    for (let summary of root.summaries.values()) {
      if (!summary.parentConversationId || summary.parentConversationId === summary.conversationId)
        continue;
      let existing = subagentLinks.get(summary.conversationId), summaryRole = summary.subagentRole || summary.agentName || null, summaryType = summary.agentName && summary.agentName !== summaryRole ? summary.agentName : null;
      if (!existing)
        subagentLinks.set(summary.conversationId, {
          parentConversationId: summary.parentConversationId,
          role: summaryRole,
          typeName: summaryType
        });
      else {
        let nextRole = existing.role || summaryRole, nextType = existing.typeName === "swarm" ? "swarm" : existing.typeName || (summary.agentName && summary.agentName !== nextRole ? summary.agentName : null);
        subagentLinks.set(summary.conversationId, {
          parentConversationId: existing.parentConversationId || summary.parentConversationId,
          role: nextRole,
          typeName: nextType
        });
      }
    }
}
function updateProjectIdSiblingMap(projectIdToPath, conversationId, projectPath, projectSource, sidebarTitles) {
  let itemSidebarProjectId = sidebarTitles.get(conversationId)?.projectId?.trim() ?? "";
  itemSidebarProjectId && !isStandaloneProjectId(itemSidebarProjectId) && !isVirtualProjectPath(projectPath) && (projectSource === "hook" || projectSource === "manual" || projectSource === "summary_db" || !projectIdToPath.has(itemSidebarProjectId)) && projectIdToPath.set(itemSidebarProjectId, projectPath);
}
function resolveConversationTitles(conversationId, isSubagent, sidebarTitles, summaryRecord) {
  let sidebarEntry = sidebarTitles.get(conversationId), customTitle = sidebarEntry?.isCustomTitle && sidebarEntry.title.trim() ? sidebarEntry.title.trim() : null, summaryTitle = summaryRecord?.title?.trim() ? sanitizePreviewText(summaryRecord.title.trim(), 120) : null, subagentSummaryRole = isSubagent && !summaryTitle && summaryRecord?.subagentRole?.trim() ? sanitizePreviewText(summaryRecord.subagentRole.trim(), 120) : null, nonCustomSidebarTitle = !isSubagent && !sidebarEntry?.isCustomTitle && sidebarEntry?.title.trim() ? sidebarEntry.title.trim() : null;
  return {
    customTitle,
    summaryTitle,
    subagentSummaryRole,
    nonCustomSidebarTitle
  };
}
function buildEffectiveSyncTitles(sidebarTitles, roots, subagentLinks) {
  let merged = /* @__PURE__ */ new Map();
  for (let [convId, entry] of sidebarTitles.entries()) {
    if (entry.isCustomTitle && entry.title.trim()) {
      merged.set(convId, entry);
      continue;
    }
    let summaryTitle = findSummaryRecord(roots, convId)?.title?.trim();
    summaryTitle ? merged.set(convId, {
      ...entry,
      title: sanitizePreviewText(summaryTitle, 120)
    }) : merged.set(convId, entry);
  }
  for (let root of roots)
    for (let summary of root.summaries.values()) {
      if (summary.parentConversationId || subagentLinks.has(summary.conversationId))
        continue;
      let cleanSummaryTitle = summary.title.trim();
      !cleanSummaryTitle || merged.has(summary.conversationId) || merged.set(summary.conversationId, {
        title: sanitizePreviewText(cleanSummaryTitle, 120),
        isCustomTitle: !1
      });
    }
  return merged;
}
function resolveProject(conversationId, parsed, hookEvents, db, subagentLinks, sidebarTitles, projectIdToPath, summaryWorkspacePaths = [], options) {
  let isRemoteMirror = !!options?.isRemoteMirror, remoteHomeOverride = isRemoteMirror ? detectRemoteHomeDir(summaryWorkspacePaths, options?.remoteHomeDir) : void 0, normalizePath = (p) => isRemoteMirror ? p : resolveWorktreeMainRoot(p), isIgnored = (p) => isIgnoredSystemPath(p, remoteHomeOverride), link = subagentLinks.get(conversationId) ?? null, parentConversationId = link?.parentConversationId ?? null, subagentRole = link?.role ?? null, subagentType = link?.typeName ?? null, manual = db.getProjectOverride(conversationId);
  if (manual)
    return {
      projectPath: manual.projectPath,
      projectSource: "manual",
      parentConversationId,
      subagentRole,
      subagentType
    };
  if (parentConversationId) {
    let parentOverride = db.getProjectOverride(parentConversationId);
    if (parentOverride)
      return {
        projectPath: parentOverride.projectPath,
        projectSource: "parent",
        parentConversationId,
        subagentRole,
        subagentType
      };
    let parentRow = db.getConversationRecord(parentConversationId);
    if (parentRow && parentRow.projectPath && parentRow.projectPath !== UNASSIGNED_PROJECT_PATH)
      return {
        projectPath: parentRow.projectPath,
        projectSource: "parent",
        parentConversationId,
        subagentRole,
        subagentType
      };
  }
  for (let ev of hookEvents) {
    for (let wp of ev.workspacePaths)
      if (wp && !isUnsafeRemotePath(wp)) {
        let normalizedWp = normalizePath(wp);
        if (!isIgnored(normalizedWp))
          return {
            projectPath: normalizedWp,
            projectSource: "hook",
            parentConversationId,
            subagentRole,
            subagentType
          };
      }
    if (ev.cwd && !isUnsafeRemotePath(ev.cwd)) {
      let normalizedCwd = normalizePath(ev.cwd);
      if (!isIgnored(normalizedCwd))
        return {
          projectPath: normalizedCwd,
          projectSource: "hook",
          parentConversationId,
          subagentRole,
          subagentType
        };
    }
  }
  for (let wp of summaryWorkspacePaths)
    if (wp && !isUnsafeRemotePath(wp)) {
      let normalizedWp = normalizePath(wp);
      if (!isIgnored(normalizedWp))
        return {
          projectPath: normalizedWp,
          projectSource: "summary_db",
          parentConversationId,
          subagentRole,
          subagentType
        };
    }
  let sidebarProjectId = sidebarTitles.get(conversationId)?.projectId?.trim() ?? "";
  if (isOutsideOfProjectId(sidebarProjectId))
    return {
      projectPath: CONVERSATIONS_PROJECT_PATH,
      projectSource: "standalone",
      parentConversationId,
      subagentRole,
      subagentType
    };
  if (sidebarProjectId && !isStandaloneProjectId(sidebarProjectId)) {
    let siblingPath = projectIdToPath.get(sidebarProjectId);
    if (siblingPath)
      return {
        projectPath: siblingPath,
        projectSource: "sidebar",
        parentConversationId,
        subagentRole,
        subagentType
      };
  }
  if (parsed) {
    let inferred = inferProjectFromPaths(parsed.candidatePaths, options);
    if (inferred)
      return {
        projectPath: inferred,
        projectSource: "inferred",
        parentConversationId,
        subagentRole,
        subagentType
      };
  }
  return isDefaultCliProjectId(sidebarProjectId) ? {
    projectPath: CONVERSATIONS_PROJECT_PATH,
    projectSource: "standalone",
    parentConversationId,
    subagentRole,
    subagentType
  } : {
    projectPath: UNASSIGNED_PROJECT_PATH,
    projectSource: "unassigned",
    parentConversationId,
    subagentRole,
    subagentType
  };
}
var inFlightScans = /* @__PURE__ */ new Map();
function runScan(options) {
  let key = options.db.dbPath, existing = inFlightScans.get(key);
  if (existing) return existing;
  let promise = runScanInternal(options).finally(() => {
    inFlightScans.delete(key);
  });
  return inFlightScans.set(key, promise), promise;
}
async function runScanInternal(options) {
  let { db, dataDir } = options, isRemoteMirror = !!options.isRemoteMirror, eventsPath = options.eventsPath ?? path5.join(dataDir, "events.jsonl"), brainRoots = options.brainRoots ?? defaultBrainRoots(), sidebarTitles = await (options.fetchSidebarTitles ?? (isRemoteMirror || process.env.NODE_ENV === "test" ? async () => /* @__PURE__ */ new Map() : () => fetchSidebarConversationTitles()))().catch(
    () => /* @__PURE__ */ new Map()
  ), antigravityRoots = deriveAntigravityRoots(brainRoots, { isRemoteMirror }), needsEnrichmentBackfill = db.getAppMeta("enrichment_version") !== ENRICHMENT_SCHEMA_VERSION, hookResult = ingestHookEvents(db, eventsPath), touchedByHooks = new Set(hookResult.touchedConversationIds), discovered = discoverTranscripts(brainRoots, db), toProcess = [], companionSigByConvId = /* @__PURE__ */ new Map(), skipped = 0, runStatusUpdated = 0;
  for (let item of discovered) {
    let indexed = db.getIndexedFile(item.transcriptPath), existingConv = db.getConversationRecord(item.conversationId), companionSig = getCompanionDbSigForConversation(
      antigravityRoots,
      item.conversationId,
      item.surface
    );
    if (companionSigByConvId.set(item.conversationId, companionSig), indexed !== null && indexed.fileSize === item.size && Math.abs(indexed.mtimeMs - item.mtimeMs) < 1 && (!existingConv || item.swarmMetaMtimeMs <= existingConv.indexedAtMs) && canSkipByCommonSignals(
      db,
      item.conversationId,
      existingConv,
      companionSig,
      touchedByHooks,
      needsEnrichmentBackfill
    )) {
      maybeSyncSkippedRunStatus(
        db,
        item.conversationId,
        existingConv,
        findSummaryRecord(antigravityRoots, item.conversationId, item.surface),
        antigravityRoots
      ) && (runStatusUpdated += 1), skipped += 1;
      continue;
    }
    toProcess.push(item);
  }
  let transcriptConvIds = new Set(discovered.map((d) => d.conversationId)), discoveredOnDiskIds = new Set(transcriptConvIds), seenDbOnlyIds = /* @__PURE__ */ new Set(), dbOnlyToProcess = [], dbOnlyDiscoveredCount = 0;
  for (let root of antigravityRoots) {
    let convDbDir = path5.join(root.rootDir, "conversations");
    if (!fs7.existsSync(convDbDir)) continue;
    let entries;
    try {
      entries = fs7.readdirSync(convDbDir, { withFileTypes: !0 });
    } catch {
      continue;
    }
    for (let entry of entries) {
      if (!entry.isFile() || entry.name.startsWith(".") || !entry.name.toLowerCase().endsWith(".db")) continue;
      let convId = entry.name.slice(0, -3);
      if (!convId || transcriptConvIds.has(convId) || seenDbOnlyIds.has(convId))
        continue;
      seenDbOnlyIds.add(convId);
      let dbPath = path5.join(convDbDir, entry.name), companionSig = getCompanionDbSignature(dbPath);
      if (!companionSig.exists) continue;
      discoveredOnDiskIds.add(convId);
      let existingConv = db.getConversationRecord(convId);
      if (canSkipByCommonSignals(
        db,
        convId,
        existingConv,
        companionSig,
        touchedByHooks,
        needsEnrichmentBackfill
      )) {
        maybeSyncSkippedRunStatus(
          db,
          convId,
          existingConv,
          findSummaryRecord(antigravityRoots, convId, root.surface),
          antigravityRoots
        ) && (runStatusUpdated += 1), dbOnlyDiscoveredCount += 1, skipped += 1;
        continue;
      }
      dbOnlyToProcess.push({
        conversationId: convId,
        dbPath,
        surface: root.surface,
        companionSig
      });
    }
  }
  let swarmMetaMap = /* @__PURE__ */ new Map();
  for (let item of discovered)
    if (item.swarmMetaMtimeMs > 0 || item.convDir) {
      let meta = readSwarmDirMetadata(item.convDir, item.conversationId);
      meta && swarmMetaMap.set(item.conversationId, meta);
    }
  let parsedMap = /* @__PURE__ */ new Map();
  for (let item of toProcess)
    try {
      let parsed = await parseTranscriptFile(
        item.transcriptPath,
        item.conversationId
      );
      parsedMap.set(item.conversationId, parsed);
    } catch {
    }
  let subagentLinks = db.getSubagentLinkMap();
  for (let [convId, parsed] of parsedMap.entries())
    for (let tc of parsed.toolCalls) {
      let links = tc.childLinks && tc.childLinks.length > 0 ? tc.childLinks : tc.childConversationId ? [{ conversationId: tc.childConversationId, role: null, typeName: null }] : [];
      if (links.length === 0) continue;
      let roleMatch = tc.argsPreview.match(/Role:\s*([^|]+)/i), typeMatch = tc.argsPreview.match(/Type:\s*([^|]+)/i), fallbackRole = roleMatch ? roleMatch[1].trim() : null, fallbackType = typeMatch ? typeMatch[1].trim() : null;
      for (let link of links)
        subagentLinks.set(link.conversationId, {
          parentConversationId: convId,
          role: link.role ?? fallbackRole,
          typeName: link.typeName ?? fallbackType
        });
    }
  for (let [convId, swarmMeta] of swarmMetaMap.entries())
    for (let link of swarmMeta.rosterLinks) {
      let existing = subagentLinks.get(link.conversationId);
      existing ? !existing.role && link.role && subagentLinks.set(link.conversationId, {
        ...existing,
        role: link.role,
        typeName: existing.typeName ?? "swarm"
      }) : subagentLinks.set(link.conversationId, {
        parentConversationId: convId,
        role: link.role,
        typeName: "swarm"
      });
    }
  mergeSummarySubagentLinks(antigravityRoots, subagentLinks);
  let swarmParentsSet = /* @__PURE__ */ new Set();
  for (let link of subagentLinks.values())
    link.typeName === "swarm" && swarmParentsSet.add(link.parentConversationId);
  let sortByParentFirst = (items) => {
    items.sort((a, b) => {
      let aSummary = findSummaryRecord(antigravityRoots, a.conversationId, a.surface), bSummary = findSummaryRecord(antigravityRoots, b.conversationId, b.surface), aDepth = aSummary && aSummary.nestingDepth > 0 ? aSummary.nestingDepth : subagentLinks.has(a.conversationId) ? 1 : 0, bDepth = bSummary && bSummary.nestingDepth > 0 ? bSummary.nestingDepth : subagentLinks.has(b.conversationId) ? 1 : 0;
      return aDepth - bDepth;
    });
  };
  sortByParentFirst(toProcess), sortByParentFirst(dbOnlyToProcess);
  let projectIdToPath = db.buildProjectIdPathMap(sidebarTitles), indexedCount = 0;
  for (let item of toProcess) {
    let parsed = parsedMap.get(item.conversationId);
    if (parsed)
      try {
        let summaryRecord = findSummaryRecord(
          antigravityRoots,
          item.conversationId,
          item.surface
        ), companionSig = companionSigByConvId.get(item.conversationId) ?? EMPTY_COMPANION_DB_SIG, genMetadata = companionSig.exists ? readConversationGenMetadata(companionSig.dbPath) : void 0, hookEvents = db.getHookEventsForConversation(item.conversationId), meta = resolveProject(
          item.conversationId,
          parsed,
          hookEvents,
          db,
          subagentLinks,
          sidebarTitles,
          projectIdToPath,
          summaryRecord?.workspacePaths ?? [],
          { isRemoteMirror, remoteHomeDir: options.remoteHomeDir }
        );
        updateProjectIdSiblingMap(
          projectIdToPath,
          item.conversationId,
          meta.projectPath,
          meta.projectSource,
          sidebarTitles
        );
        let swarmMeta = swarmMetaMap.get(item.conversationId), swarmRole = meta.subagentType === "swarm" || parsed.detectedSwarmRole === "worker" ? "worker" : swarmMeta?.hasPlan || swarmParentsSet.has(item.conversationId) || parsed.detectedSwarmRole === "coordinator" ? "coordinator" : null, swarmTitle = parsed.swarmTitle || swarmMeta?.planTitle || null, swarmTasks = swarmMeta?.tasks && Object.keys(swarmMeta.tasks).length > 0 ? swarmMeta.tasks : void 0, isSubagent = !!meta.parentConversationId, titleChoice = resolveConversationTitles(
          item.conversationId,
          isSubagent,
          sidebarTitles,
          summaryRecord
        ), sidebarTitleForAnalyze = isSubagent ? null : titleChoice.customTitle ?? titleChoice.summaryTitle ?? titleChoice.nonCustomSidebarTitle ?? null, analyzed = analyzeConversation(parsed, hookEvents, {
          surface: item.surface,
          ...meta,
          sidebarTitle: sidebarTitleForAnalyze,
          swarmRole,
          swarmTitle,
          swarmTasks,
          genMetadata,
          telemetrySource: "transcript",
          runStatus: summaryRecord?.runStatus ?? "idle",
          lifecycleStatus: resolveArchivedFlag(
            item.conversationId,
            item.surface,
            antigravityRoots,
            sidebarTitles
          ) ? "archived" : "active",
          dbMtimeMs: companionSig.dbMtimeMs,
          dbWalSize: companionSig.walSize,
          autoCompactOverride: process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE
        });
        if (isSubagent) {
          let subagentTitleOverride = titleChoice.customTitle ?? titleChoice.summaryTitle ?? titleChoice.subagentSummaryRole;
          subagentTitleOverride && (analyzed.title = subagentTitleOverride, (titleChoice.customTitle || titleChoice.summaryTitle) && (analyzed.titleSource = "sidebar"));
        }
        analyzed.hostId = LOCAL_HOST_ID, analyzed.remoteProjectName = isVirtualProjectPath(analyzed.projectPath) ? null : projectDisplayName(
          analyzed.projectPath,
          isRemoteMirror ? { isRemote: !0 } : void 0
        ), db.upsertConversation(analyzed), db.upsertIndexedFile({
          path: item.transcriptPath,
          fileSize: item.size,
          mtimeMs: item.mtimeMs,
          lastOffset: item.size,
          updatedAtMs: Date.now()
        }), indexedCount += 1;
      } catch (err) {
        process.stderr.write(
          `[flight-recorder] skip conversation ${item.conversationId}: ${err instanceof Error ? err.message : String(err)}
`
        );
      }
  }
  for (let item of dbOnlyToProcess)
    try {
      let genMetadata = readConversationGenMetadata(item.dbPath);
      if (genMetadata.length === 0)
        continue;
      dbOnlyDiscoveredCount += 1;
      let summaryRecord = findSummaryRecord(
        antigravityRoots,
        item.conversationId,
        item.surface
      ), trajectoryMeta = readTrajectoryMetadataBlob(item.dbPath), hookEvents = db.getHookEventsForConversation(item.conversationId), summaryWorkspaceCandidates = summaryRecord && summaryRecord.workspacePaths.length > 0 ? [...summaryRecord.workspacePaths, ...trajectoryMeta?.workspacePaths ?? []] : trajectoryMeta?.workspacePaths ?? [], meta = resolveProject(
        item.conversationId,
        null,
        hookEvents,
        db,
        subagentLinks,
        sidebarTitles,
        projectIdToPath,
        summaryWorkspaceCandidates,
        { isRemoteMirror, remoteHomeDir: options.remoteHomeDir }
      );
      updateProjectIdSiblingMap(
        projectIdToPath,
        item.conversationId,
        meta.projectPath,
        meta.projectSource,
        sidebarTitles
      );
      let isSubagent = !!meta.parentConversationId, titleChoice = resolveConversationTitles(
        item.conversationId,
        isSubagent,
        sidebarTitles,
        summaryRecord
      ), resolvedTitle = titleChoice.customTitle ?? titleChoice.summaryTitle ?? titleChoice.subagentSummaryRole ?? (isSubagent && meta.subagentRole ? sanitizePreviewText(meta.subagentRole, 120) : null) ?? titleChoice.nonCustomSidebarTitle ?? "", startedAtMs = trajectoryMeta?.startedAtMs ?? 0, endedAtMs = Math.max(
        summaryRecord?.lastModifiedMs ?? 0,
        item.companionSig.walMtimeMs,
        item.companionSig.dbMtimeMs
      ), analyzed = analyzeDbOnlyConversation({
        conversationId: item.conversationId,
        surface: item.surface,
        projectPath: meta.projectPath,
        projectSource: meta.projectSource,
        title: resolvedTitle,
        parentConversationId: meta.parentConversationId,
        subagentRole: meta.subagentRole,
        subagentType: meta.subagentType,
        runStatus: summaryRecord?.runStatus ?? "idle",
        lifecycleStatus: resolveArchivedFlag(
          item.conversationId,
          item.surface,
          antigravityRoots,
          sidebarTitles
        ) ? "archived" : "active",
        startedAtMs,
        endedAtMs,
        dbPath: item.dbPath,
        dbMtimeMs: item.companionSig.dbMtimeMs,
        dbWalSize: item.companionSig.walSize,
        genMetadata,
        autoCompactOverride: process.env.AGY_CLI_AUTO_COMPACT_OVERRIDE
      });
      analyzed.hostId = LOCAL_HOST_ID, analyzed.remoteProjectName = isVirtualProjectPath(analyzed.projectPath) ? null : projectDisplayName(
        analyzed.projectPath,
        isRemoteMirror ? { isRemote: !0 } : void 0
      ), db.upsertConversation(analyzed), indexedCount += 1;
    } catch (err) {
      process.stderr.write(
        `[flight-recorder] skip db-only conversation ${item.conversationId}: ${err instanceof Error ? err.message : String(err)}
`
      );
    }
  for (let [childId, link] of subagentLinks.entries()) {
    let childRow = db.getConversationRecord(childId), parentRow = db.getConversationRecord(link.parentConversationId);
    if (!childRow || !parentRow || childRow.hostId !== LOCAL_HOST_ID || parentRow.hostId !== LOCAL_HOST_ID)
      continue;
    let needsLinkUpdate = childRow.parentConversationId !== link.parentConversationId || link.role !== null && childRow.subagentRole !== link.role || link.typeName !== null && childRow.subagentType !== link.typeName, needsProjectInherit = childRow.projectSource !== "manual" && parentRow.projectPath !== "Unassigned" && childRow.projectPath !== parentRow.projectPath, needsTitleUpdate = (childRow.title === childId.slice(0, 8) || !childRow.title) && !!(link.role || link.typeName), needsSwarmWorkerRole = link.typeName === "swarm" && childRow.swarmRole !== "worker";
    (needsLinkUpdate || needsProjectInherit || needsTitleUpdate || needsSwarmWorkerRole) && db.db.prepare(`
          UPDATE conversations
          SET parent_conversation_id = ?,
              subagent_role = COALESCE(?, subagent_role),
              subagent_type = COALESCE(?, subagent_type),
              swarm_role = CASE WHEN ? = 'swarm' THEN 'worker' ELSE swarm_role END,
              title = CASE WHEN title = ? OR title = '' THEN COALESCE(?, ?, title) ELSE title END,
              project_path = CASE WHEN project_source != 'manual' AND ? != 'Unassigned' THEN ? ELSE project_path END,
              project_source = CASE WHEN project_source != 'manual' AND ? != 'Unassigned' THEN 'parent' ELSE project_source END
          WHERE conversation_id = ?
        `).run(
      link.parentConversationId,
      link.role,
      link.typeName,
      link.typeName ?? "",
      childId.slice(0, 8),
      link.role,
      link.typeName,
      parentRow.projectPath,
      parentRow.projectPath,
      parentRow.projectPath,
      childId
    ), link.typeName === "swarm" && !parentRow.swarmRole && db.db.prepare("UPDATE conversations SET swarm_role = 'coordinator' WHERE conversation_id = ?").run(parentRow.conversationId);
  }
  runStatusUpdated += reconcileStaleRunningConversations(db, antigravityRoots);
  let lifecycleStatusUpdated = reconcileLocalLifecycleStatuses(
    db,
    antigravityRoots,
    sidebarTitles,
    discoveredOnDiskIds
  ), effectiveTitlesForSync = buildEffectiveSyncTitles(
    sidebarTitles,
    antigravityRoots,
    subagentLinks
  ), titlesUpdated = effectiveTitlesForSync.size > 0 ? db.syncSidebarTitles(effectiveTitlesForSync) : 0, projectsUpdated = sidebarTitles.size > 0 ? db.syncSidebarProjects(sidebarTitles) : 0;
  needsEnrichmentBackfill && db.setAppMeta("enrichment_version", ENRICHMENT_SCHEMA_VERSION);
  let remoteStats = options.skipRemoteSnapshotIngest ? {
    snapshotsDiscovered: 0,
    snapshotsImported: 0,
    conversationsImported: 0,
    hostsRemoved: 0
  } : ingestRemoteSnapshots(db, dataDir);
  return {
    hookEventsIngested: hookResult.ingestedCount,
    transcriptsDiscovered: discovered.length + dbOnlyDiscoveredCount,
    transcriptsIndexed: indexedCount,
    transcriptsSkipped: skipped,
    titlesUpdated,
    projectsUpdated,
    runStatusUpdated,
    lifecycleStatusUpdated,
    remoteSnapshotsImported: remoteStats.snapshotsImported,
    remoteConversationsImported: remoteStats.conversationsImported,
    remoteHostsRemoved: remoteStats.hostsRemoved
  };
}

// src/server/remoteSnapshots.ts
function loadDatabaseSync3() {
  let req = createRequire3(import.meta.url), origEmit = process.emitWarning;
  process.emitWarning = ((warning, ...args) => {
    let msg = typeof warning == "string" ? warning : warning?.message ?? "";
    if (!((typeof args[0] == "string" ? args[0] : args[0]?.type ?? warning?.name ?? "") === "ExperimentalWarning" && /sqlite/i.test(msg)))
      return origEmit.call(process, warning, ...args);
  });
  try {
    return req("node:sqlite").DatabaseSync;
  } finally {
    process.emitWarning = origEmit;
  }
}
var DatabaseSync3 = loadDatabaseSync3(), REMOTES_DIR_NAME = "remotes", SAVED_HOSTS_FILE_NAME = "remote-hosts.json", SYNC_STATUS_FILE_NAME = "remote-sync-status.json", SQLITE_MAGIC = Buffer.from("SQLite format 3\0", "utf8"), MAX_SNAPSHOT_FILE_BYTES = 256 * 1024 * 1024, MAX_UPLOAD_DECODED_BYTES = 32 * 1024 * 1024, STALE_REMOTE_RUNNING_MS = 600 * 1e3, CONTROL_CHAR_RE3 = /[\u0000-\u001f\u007f]/, VALID_SYNC_MODES = /* @__PURE__ */ new Set(["auto", "raw", "sqlite"]), VALID_SYNC_TRANSPORTS = /* @__PURE__ */ new Set(["auto", "rsync", "tar"]), REQUIRED_TABLES = [
  "conversations",
  "turns",
  "planner_steps",
  "tool_calls"
];
function getRemotesDir(dataDir) {
  return path6.join(dataDir, REMOTES_DIR_NAME);
}
function getSavedRemoteHostsPath(dataDir) {
  return path6.join(dataDir, SAVED_HOSTS_FILE_NAME);
}
function getRemoteSyncStatusPath(dataDir) {
  return path6.join(dataDir, SYNC_STATUS_FILE_NAME);
}
var VALID_SYNC_STATUS_KINDS = /* @__PURE__ */ new Set([
  "ok",
  "unreachable",
  "error"
]);
function getRemoteSyncStatusMtimeMs(dataDir) {
  let filePath = getRemoteSyncStatusPath(dataDir);
  try {
    let stat = fs8.lstatSync(filePath);
    return stat.isSymbolicLink() || !stat.isFile() ? 0 : stat.mtimeMs;
  } catch {
    return 0;
  }
}
function loadRemoteSyncStatuses(dataDir) {
  let filePath = getRemoteSyncStatusPath(dataDir);
  try {
    let stat = fs8.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return {};
    let parsed = JSON.parse(fs8.readFileSync(filePath, "utf8"));
    if (!parsed || typeof parsed != "object" || !parsed.hosts || typeof parsed.hosts != "object")
      return {};
    let result = {};
    for (let [rawId, rawEntry] of Object.entries(parsed.hosts)) {
      let hostId = normalizeHostId(rawId);
      if (!hostId || !rawEntry || typeof rawEntry != "object") continue;
      let entry = rawEntry;
      VALID_SYNC_STATUS_KINDS.has(entry.status) && (result[hostId] = {
        status: entry.status,
        code: typeof entry.code == "string" ? entry.code : null,
        message: typeof entry.message == "string" ? entry.message : null,
        checkedAtMs: typeof entry.checkedAtMs == "number" && Number.isFinite(entry.checkedAtMs) ? entry.checkedAtMs : 0,
        lastSuccessAtMs: typeof entry.lastSuccessAtMs == "number" && Number.isFinite(entry.lastSuccessAtMs) ? entry.lastSuccessAtMs : null
      });
    }
    return result;
  } catch {
    return {};
  }
}
function deleteRemoteSyncStatus(dataDir, rawHostId) {
  let hostId = normalizeHostId(rawHostId);
  if (!hostId) return !1;
  let statuses = loadRemoteSyncStatuses(dataDir);
  if (!(hostId in statuses)) return !1;
  delete statuses[hostId], fs8.mkdirSync(dataDir, { recursive: !0, mode: 448 });
  let filePath = getRemoteSyncStatusPath(dataDir), tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  try {
    if (fs8.writeFileSync(tmpPath, `${JSON.stringify({ hosts: statuses }, null, 2)}
`, {
      mode: 384
    }), fs8.renameSync(tmpPath, filePath), process.platform !== "win32")
      try {
        fs8.chmodSync(filePath, 384);
      } catch {
      }
  } catch (err) {
    try {
      fs8.existsSync(tmpPath) && fs8.unlinkSync(tmpPath);
    } catch {
    }
    throw err;
  }
  return !0;
}
function writeSavedRemoteHostsAtomic(dataDir, hosts) {
  fs8.mkdirSync(dataDir, { recursive: !0, mode: 448 });
  let filePath = getSavedRemoteHostsPath(dataDir), tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  try {
    if (fs8.writeFileSync(tmpPath, `${JSON.stringify(hosts, null, 2)}
`, {
      mode: 384
    }), fs8.renameSync(tmpPath, filePath), process.platform !== "win32")
      try {
        fs8.chmodSync(filePath, 384);
      } catch {
      }
  } catch (err) {
    try {
      fs8.existsSync(tmpPath) && fs8.unlinkSync(tmpPath);
    } catch {
    }
    throw err;
  }
}
function loadSavedRemoteHostConfigs(dataDir) {
  let filePath = getSavedRemoteHostsPath(dataDir);
  try {
    let stat = fs8.lstatSync(filePath);
    if (stat.isSymbolicLink() || !stat.isFile()) return [];
    let raw = fs8.readFileSync(filePath, "utf8"), parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let seen = /* @__PURE__ */ new Set(), hosts = [];
    for (let item of parsed) {
      if (!item || typeof item != "object") continue;
      let obj = item, hostId = normalizeHostId(String(obj.hostId ?? "")), sshTarget = typeof obj.sshTarget == "string" ? obj.sshTarget.trim() : "";
      if (!hostId || seen.has(hostId) || !sshTarget || sshTarget.startsWith("-") || CONTROL_CHAR_RE3.test(sshTarget) || /\s/.test(sshTarget))
        continue;
      seen.add(hostId);
      let mode = VALID_SYNC_MODES.has(obj.mode) ? obj.mode : "auto", transport = VALID_SYNC_TRANSPORTS.has(
        obj.transport
      ) ? obj.transport : "auto", remotePath = typeof obj.remotePath == "string" && obj.remotePath.trim() && !CONTROL_CHAR_RE3.test(obj.remotePath) ? obj.remotePath.trim() : null, remoteHome = typeof obj.remoteHome == "string" && obj.remoteHome.trim() && !CONTROL_CHAR_RE3.test(obj.remoteHome) ? obj.remoteHome.trim() : null;
      hosts.push({
        hostId,
        sshTarget,
        mode,
        transport,
        remotePath,
        remoteHome
      });
    }
    return hosts.sort((a, b) => a.hostId.localeCompare(b.hostId)), hosts;
  } catch {
    return [];
  }
}
function saveRemoteHostConfig(dataDir, input) {
  let rawSshTarget = String(input.sshTarget ?? "");
  if (CONTROL_CHAR_RE3.test(rawSshTarget))
    throw new Error("Invalid SSH target: control characters are not allowed.");
  let sshTarget = rawSshTarget.trim();
  if (!sshTarget)
    throw new Error("SSH target is required (e.g. ubuntu@10.0.0.5 or devbox).");
  if (sshTarget.startsWith("-") || /\s/.test(sshTarget))
    throw new Error(
      `Invalid SSH target "${sshTarget}". Enter a single host alias or user@host without spaces or leading "-".`
    );
  let rawHostId = typeof input.hostId == "string" ? input.hostId.trim() : "", hostId = rawHostId ? normalizeHostId(rawHostId) : deriveHostIdFromSshTarget(sshTarget);
  if (!hostId)
    throw new Error(
      rawHostId ? `Invalid host label "${rawHostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").` : `Could not derive a valid host label from "${sshTarget}". Enter a custom host label.`
    );
  let mode = VALID_SYNC_MODES.has(input.mode) ? input.mode : "raw", transport = VALID_SYNC_TRANSPORTS.has(
    input.transport
  ) ? input.transport : "auto", rawRemotePath = typeof input.remotePath == "string" ? input.remotePath : "";
  if (CONTROL_CHAR_RE3.test(rawRemotePath))
    throw new Error("Invalid remotePath value.");
  let remotePath = rawRemotePath.trim() || null, rawRemoteHome = typeof input.remoteHome == "string" ? input.remoteHome : "";
  if (CONTROL_CHAR_RE3.test(rawRemoteHome))
    throw new Error("Invalid remoteHome value.");
  let remoteHome = rawRemoteHome.trim() || null, saved = {
    hostId,
    sshTarget,
    mode,
    transport,
    remotePath,
    remoteHome
  }, hosts = loadSavedRemoteHostConfigs(dataDir).filter(
    (h) => h.hostId !== hostId
  );
  return hosts.push(saved), hosts.sort((a, b) => a.hostId.localeCompare(b.hostId)), writeSavedRemoteHostsAtomic(dataDir, hosts), { saved, hosts };
}
function deleteRemoteHostConfig(dataDir, rawHostId) {
  let hostId = normalizeHostId(rawHostId);
  if (!hostId)
    throw new Error(`Invalid remote host ID "${rawHostId}".`);
  let existing = loadSavedRemoteHostConfigs(dataDir), next = existing.filter((h) => h.hostId !== hostId), removed = next.length !== existing.length;
  return removed && writeSavedRemoteHostsAtomic(dataDir, next), { removed, hosts: next };
}
function isValidSqliteHeader(buf) {
  return buf.length < SQLITE_MAGIC.length ? !1 : Buffer.from(buf.subarray(0, SQLITE_MAGIC.length)).equals(SQLITE_MAGIC);
}
function hasValidSqliteFileHeader(filePath) {
  let fd = null;
  try {
    fd = fs8.openSync(filePath, "r");
    let header = Buffer.alloc(SQLITE_MAGIC.length);
    return fs8.readSync(fd, header, 0, SQLITE_MAGIC.length, 0) === SQLITE_MAGIC.length && isValidSqliteHeader(header);
  } catch {
    return !1;
  } finally {
    if (fd !== null)
      try {
        fs8.closeSync(fd);
      } catch {
      }
  }
}
function resolveSnapshotPath(remotesDir, hostId) {
  let safeHostId = normalizeHostId(hostId);
  if (!safeHostId)
    throw new Error(`Invalid remote host ID: ${hostId}`);
  let baseDir = path6.resolve(remotesDir), candidate = path6.resolve(baseDir, `${safeHostId}.sqlite`), rel = path6.relative(baseDir, candidate);
  if (rel.startsWith("..") || path6.isAbsolute(rel) || path6.dirname(rel) !== ".")
    throw new Error(`Invalid snapshot path for host: ${hostId}`);
  return candidate;
}
function writeRemoteSnapshotFile(dataDir, hostId, bytes, maxBytes = MAX_UPLOAD_DECODED_BYTES) {
  let safeHostId = normalizeHostId(hostId);
  if (!safeHostId)
    throw new Error(
      `Invalid host ID "${hostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").`
    );
  if (!bytes || bytes.length === 0)
    throw new Error("Snapshot file is empty.");
  if (bytes.length > maxBytes)
    throw new Error(
      `Snapshot exceeds the ${Math.round(maxBytes / (1024 * 1024))} MiB limit. Use scripts/sync-remote.mjs or scp instead.`
    );
  if (!isValidSqliteHeader(bytes))
    throw new Error("File is not a valid SQLite database (missing SQLite format 3 header).");
  let remotesDir = getRemotesDir(dataDir);
  fs8.mkdirSync(remotesDir, { recursive: !0, mode: 448 });
  let filePath = resolveSnapshotPath(remotesDir, safeHostId), tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  try {
    if (fs8.writeFileSync(tmpPath, bytes, { mode: 384 }), fs8.renameSync(tmpPath, filePath), process.platform !== "win32")
      try {
        fs8.chmodSync(remotesDir, 448), fs8.chmodSync(filePath, 384);
      } catch {
      }
    for (let suffix of ["-wal", "-shm"])
      try {
        fs8.existsSync(`${filePath}${suffix}`) && fs8.unlinkSync(`${filePath}${suffix}`);
      } catch {
      }
    let stat = fs8.statSync(filePath);
    return {
      hostId: safeHostId,
      filePath,
      fileSize: stat.size,
      mtimeMs: stat.mtimeMs
    };
  } catch (err) {
    try {
      fs8.existsSync(tmpPath) && fs8.unlinkSync(tmpPath);
    } catch {
    }
    throw err;
  }
}
function removeRemoteSnapshotFile(dataDir, hostId) {
  let safeHostId = normalizeHostId(hostId);
  if (!safeHostId)
    throw new Error(`Invalid remote host ID: ${hostId}`);
  let remotesDir = getRemotesDir(dataDir), filePath = resolveSnapshotPath(remotesDir, safeHostId), removed = !1;
  for (let suffix of ["", "-wal", "-shm"]) {
    let target = `${filePath}${suffix}`;
    try {
      fs8.existsSync(target) && (fs8.unlinkSync(target), suffix === "" && (removed = !0));
    } catch {
    }
  }
  return removed;
}
function safeJsonParse2(raw, fallback) {
  if (typeof raw != "string" || !raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function parseErrorTriageSafe(raw) {
  let parsed = safeJsonParse2(raw, null);
  if (!parsed || typeof parsed != "object" || Array.isArray(parsed))
    return null;
  let obj = parsed;
  return obj.verdict !== "error" && obj.verdict !== "expected" || typeof obj.headline != "string" ? null : parsed;
}
function getTableNames(db) {
  let rows = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all(), names = /* @__PURE__ */ new Set();
  for (let r of rows)
    typeof r.name == "string" && r.name && names.add(r.name);
  return names;
}
function getTableColumns2(db, tableName) {
  let rows = db.prepare(`PRAGMA table_info(${tableName})`).all(), cols = /* @__PURE__ */ new Set();
  for (let r of rows)
    typeof r.name == "string" && r.name && cols.add(r.name);
  return cols;
}
function parseSurface(val) {
  return val === "antigravity" || val === "cli" || val === "ide" ? val : "unknown";
}
function parseProjectSource(val) {
  switch (val) {
    case "manual":
    case "hook":
    case "summary_db":
    case "parent":
    case "sidebar":
    case "standalone":
    case "inferred":
    case "unassigned":
      return val;
    default:
      return "unassigned";
  }
}
function parseRunStatus(val, isStaleSnapshot) {
  return val === "killed" ? "killed" : val === "running" ? isStaleSnapshot ? "idle" : "running" : "idle";
}
function parseLifecycleStatus(val) {
  return val === "archived" || val === "deleted" ? val : "active";
}
function parseSwarmRole(val) {
  return val === "coordinator" || val === "worker" ? val : null;
}
function parseTelemetrySource(val) {
  return val === "db_only" ? "db_only" : "transcript";
}
function parseTitleSource(val) {
  return val === "sidebar" ? "sidebar" : "prompt";
}
function toFiniteNumber(val, fallback = 0) {
  let n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}
function toNullableNumber(val) {
  if (val == null || val === "") return null;
  let n = Number(val);
  return Number.isFinite(n) ? n : null;
}
function toNullableString(val) {
  if (typeof val != "string") return null;
  let trimmed = val.trim();
  return trimmed || null;
}
function importSingleSnapshot(localDb, hostId, displayName, fileName, filePath, stat) {
  if (!hasValidSqliteFileHeader(filePath))
    throw new Error("Invalid SQLite header (expected SQLite format 3).");
  let src = null;
  try {
    src = new DatabaseSync3(filePath, { readOnly: !0, timeout: 500 });
    let tables = getTableNames(src), missingTables = REQUIRED_TABLES.filter((t) => !tables.has(t));
    if (missingTables.length > 0)
      throw new Error(
        `Missing required Flight Recorder table(s): ${missingTables.join(", ")}`
      );
    let convCols = getTableColumns2(src, "conversations"), stepCols = getTableColumns2(src, "planner_steps"), hasModelErrTable = tables.has("model_error_signals");
    if (!convCols.has("conversation_id") || !convCols.has("project_path"))
      throw new Error("Invalid conversations table schema.");
    let convQuery = convCols.has("host_id") ? "SELECT * FROM conversations WHERE host_id = 'local' OR host_id IS NULL OR host_id = ''" : "SELECT * FROM conversations", convRows = src.prepare(convQuery).all(), localOwnedIds = new Set(localDb.getConversationIdsForHost(LOCAL_HOST_ID)), existingHostIds = new Set(localDb.getConversationIdsForHost(hostId)), importedIds = /* @__PURE__ */ new Set(), isStaleSnapshot = Date.now() - stat.mtimeMs > STALE_REMOTE_RUNNING_MS, turnsStmt = src.prepare(
      "SELECT * FROM turns WHERE conversation_id = ? ORDER BY turn_index ASC"
    ), stepsOrderBy = stepCols.has("seq_index") ? "seq_index ASC" : "step_index ASC", stepsStmt = src.prepare(
      `SELECT * FROM planner_steps WHERE conversation_id = ? ORDER BY ${stepsOrderBy}`
    ), toolsStmt = src.prepare(
      "SELECT * FROM tool_calls WHERE conversation_id = ? ORDER BY step_index ASC"
    ), modelErrStmt = hasModelErrTable ? src.prepare(
      "SELECT model, error_ts_ms, reason FROM model_error_signals WHERE conversation_id = ?"
    ) : null;
    for (let r of convRows) {
      let convId = toNullableString(r.conversation_id);
      if (!convId || localOwnedIds.has(convId)) continue;
      let rawProjectPath = toNullableString(r.project_path) ?? UNASSIGNED_PROJECT_PATH, localOverride = localDb.getProjectOverride(convId), projectPath = localOverride?.projectPath ?? rawProjectPath, projectSource = localOverride ? "manual" : parseProjectSource(r.project_source), sourceProjectName = toNullableString(r.project_name), remoteProjectName = localOverride && isVirtualProjectPath(localOverride.projectPath) ? null : localOverride ? pathBaseName(localOverride.projectPath) || localOverride.projectPath : sourceProjectName ?? (isVirtualProjectPath(rawProjectPath) ? null : pathBaseName(rawProjectPath) || rawProjectPath), turns = turnsStmt.all(convId).map((t) => {
        let inputTokens = toFiniteNumber(t.input_tokens), cacheReadTokens = toFiniteNumber(t.cache_read_tokens), denom = inputTokens + cacheReadTokens;
        return {
          turnIndex: toFiniteNumber(t.turn_index),
          promptPreview: String(t.prompt_preview ?? ""),
          slashCommand: toNullableString(t.slash_command),
          startedAtMs: toFiniteNumber(t.started_at_ms),
          endedAtMs: toFiniteNumber(t.ended_at_ms),
          activeMs: toFiniteNumber(t.active_ms),
          modelMs: toFiniteNumber(t.model_ms),
          toolWallMs: toFiniteNumber(t.tool_wall_ms),
          userIdleBeforeMs: toFiniteNumber(t.user_idle_before_ms),
          inputTokens,
          cacheReadTokens,
          outputTokens: toFiniteNumber(t.output_tokens),
          cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0
        };
      }), plannerSteps = stepsStmt.all(convId).map((s) => {
        let inputTokens = toFiniteNumber(s.input_tokens), cacheReadTokens = toFiniteNumber(s.cache_read_tokens), denom = inputTokens + cacheReadTokens;
        return {
          stepIndex: toFiniteNumber(s.step_index),
          turnIndex: toFiniteNumber(s.turn_index),
          model: String(s.model ?? "unknown"),
          createdAtMs: toFiniteNumber(s.created_at_ms),
          completedAtMs: toNullableNumber(s.completed_at_ms),
          modelDurationMs: toFiniteNumber(s.model_duration_ms),
          inputTokens,
          cacheReadTokens,
          outputTokens: toFiniteNumber(s.output_tokens),
          totalContextTokens: toFiniteNumber(s.total_context_tokens),
          cacheHitRatio: denom > 0 ? cacheReadTokens / denom : 0,
          isCacheMiss: Number(s.is_cache_miss ?? 0) === 1,
          cacheMissCause: toNullableString(s.cache_miss_cause),
          thinkingChars: toFiniteNumber(s.thinking_chars),
          contentChars: toFiniteNumber(s.content_chars),
          toolCallCount: toFiniteNumber(s.tool_call_count),
          status: String(s.status ?? ""),
          attributedSummary: String(s.attributed_summary ?? ""),
          liveContextTokens: toNullableNumber(s.live_context_tokens),
          contextLimitTokens: toNullableNumber(s.context_limit_tokens),
          thinkingTokens: toNullableNumber(s.thinking_tokens),
          responseTokens: toNullableNumber(s.response_tokens),
          isCompaction: Number(s.is_compaction ?? 0) === 1,
          compactedTokens: toFiniteNumber(s.compacted_tokens)
        };
      }), toolCalls = toolsStmt.all(convId).map((tc) => {
        let childConversationId = toNullableString(tc.child_conversation_id), parsedLinks = safeJsonParse2(
          tc.child_conversation_ids_json,
          []
        ).filter(
          (l) => l && typeof l.conversationId == "string" && l.conversationId.length > 0
        ), childLinks = parsedLinks.length > 0 ? parsedLinks : childConversationId ? [{ conversationId: childConversationId, role: null, typeName: null }] : [], childConversationIds = childLinks.map((l) => l.conversationId);
        return {
          stepIndex: toFiniteNumber(tc.step_index),
          plannerStepIndex: toFiniteNumber(tc.planner_step_index),
          turnIndex: toFiniteNumber(tc.turn_index),
          toolCallId: toNullableString(tc.tool_call_id),
          toolName: String(tc.tool_name ?? "unknown"),
          category: String(tc.category ?? "other"),
          mcpServer: toNullableString(tc.mcp_server),
          skillName: toNullableString(tc.skill_name),
          skillPlugin: toNullableString(tc.skill_plugin),
          targetPath: toNullableString(tc.target_path),
          childConversationId,
          ...childConversationIds.length > 0 ? { childConversationIds } : {},
          ...childLinks.length > 0 ? { childLinks } : {},
          startedAtMs: toNullableNumber(tc.started_at_ms),
          completedAtMs: toNullableNumber(tc.completed_at_ms),
          durationMs: toFiniteNumber(tc.duration_ms),
          argsPreview: String(tc.args_preview ?? ""),
          resultBytes: toFiniteNumber(tc.result_bytes),
          estResultTokens: toFiniteNumber(tc.est_result_tokens),
          attributedInputTokens: toFiniteNumber(tc.attributed_input_tokens),
          compoundedCacheTokens: toFiniteNumber(tc.compounded_cache_tokens),
          isError: Number(tc.is_error ?? 0) === 1,
          errorPreview: toNullableString(tc.error_preview),
          exitCode: toNullableNumber(tc.exit_code),
          errorTriage: parseErrorTriageSafe(tc.error_triage_json),
          agentTake: toNullableString(tc.agent_take)
        };
      }), modelUnavailableErrors = modelErrStmt ? modelErrStmt.all(convId).map((e) => ({
        model: String(e.model ?? "").trim(),
        tsMs: toFiniteNumber(e.error_ts_ms),
        reason: String(e.reason ?? "")
      })).filter((e) => e.model.length > 0) : [], persistInput = {
        conversationId: convId,
        hostId,
        remoteProjectName,
        title: String(r.title ?? convId.slice(0, 8)),
        titleSource: parseTitleSource(r.title_source),
        firstPromptPreview: toNullableString(r.first_prompt_preview),
        surface: parseSurface(r.surface),
        transcriptPath: String(r.transcript_path ?? ""),
        projectPath,
        projectSource,
        parentConversationId: toNullableString(r.parent_conversation_id),
        subagentRole: toNullableString(r.subagent_role),
        subagentType: toNullableString(r.subagent_type),
        swarmRole: parseSwarmRole(r.swarm_role),
        swarmTitle: toNullableString(r.swarm_title),
        swarmTasks: safeJsonParse2(r.swarm_tasks_json, {}),
        startedAtMs: toFiniteNumber(r.started_at_ms),
        endedAtMs: toFiniteNumber(r.ended_at_ms),
        terminationReason: toNullableString(r.termination_reason),
        models: safeJsonParse2(r.models_json, []),
        slashCommands: safeJsonParse2(r.slash_commands_json, []),
        skillsUsed: safeJsonParse2(r.skills_used_json, []),
        hasLiveHooks: Number(r.has_live_hooks ?? 0) === 1,
        hasTokenTelemetry: r.has_token_telemetry === void 0 || r.has_token_telemetry === null ? !0 : Number(r.has_token_telemetry) === 1,
        inputTokens: toFiniteNumber(r.input_tokens),
        cacheReadTokens: toFiniteNumber(r.cache_read_tokens),
        outputTokens: toFiniteNumber(r.output_tokens),
        peakContextTokens: toFiniteNumber(r.peak_context_tokens),
        telemetrySource: parseTelemetrySource(r.telemetry_source),
        contextLimitTokens: toNullableNumber(r.context_limit_tokens),
        peakLiveContextTokens: toFiniteNumber(r.peak_live_context_tokens),
        peakFillRatio: toFiniteNumber(r.peak_fill_ratio),
        thinkingTokens: toNullableNumber(r.thinking_tokens),
        responseTokens: toNullableNumber(r.response_tokens),
        compactionCount: toFiniteNumber(r.compaction_count),
        runStatus: parseRunStatus(r.run_status, isStaleSnapshot),
        lifecycleStatus: parseLifecycleStatus(r.lifecycle_status),
        dbMtimeMs: toFiniteNumber(r.db_mtime_ms),
        dbWalSize: toFiniteNumber(r.db_wal_size),
        activeMs: toFiniteNumber(r.active_ms),
        modelMs: toFiniteNumber(r.model_ms),
        toolWallMs: toFiniteNumber(r.tool_wall_ms),
        toolSumMs: toFiniteNumber(r.tool_sum_ms),
        userIdleMs: toFiniteNumber(r.user_idle_ms),
        wallClockMs: toFiniteNumber(r.wall_clock_ms),
        errorCount: toFiniteNumber(r.error_count),
        turns,
        plannerSteps,
        toolCalls,
        diagnostics: safeJsonParse2(r.diagnostics_json, []),
        filesTouched: safeJsonParse2(r.files_touched_json, []),
        modelUnavailableErrors,
        indexedAtMs: toFiniteNumber(r.indexed_at_ms, Date.now())
      };
      localDb.upsertConversation(persistInput), importedIds.add(convId);
    }
    let toPrune = Array.from(existingHostIds).filter((id) => !importedIds.has(id));
    return toPrune.length > 0 && localDb.deleteConversationsByIds(toPrune), localDb.upsertRemoteHost({
      hostId,
      displayName,
      sourceFile: fileName,
      fileSize: stat.size,
      fileMtimeMs: stat.mtimeMs,
      lastSyncedAtMs: Date.now(),
      conversationCount: importedIds.size,
      lastError: null
    }), { importedConversations: importedIds.size };
  } finally {
    if (src)
      try {
        src.close();
      } catch {
      }
  }
}
function ingestRemoteSnapshots(db, dataDir, options = {}) {
  let stats = {
    snapshotsDiscovered: 0,
    snapshotsImported: 0,
    conversationsImported: 0,
    hostsRemoved: 0
  }, remotesDir = getRemotesDir(dataDir), existingHosts = db.getRemoteHosts();
  if (!fs8.existsSync(remotesDir)) {
    for (let h of existingHosts)
      db.deleteRemoteHost(h.hostId), stats.hostsRemoved += 1;
    return stats;
  }
  let entries;
  try {
    entries = fs8.readdirSync(remotesDir, { withFileTypes: !0 });
  } catch {
    return stats;
  }
  let seenHostIds = /* @__PURE__ */ new Set();
  for (let entry of entries) {
    let fileName = entry.name;
    if (fileName.startsWith(".") || !fileName.toLowerCase().endsWith(".sqlite")) continue;
    let fullPath = path6.join(remotesDir, fileName), lstat;
    try {
      lstat = fs8.lstatSync(fullPath);
    } catch {
      continue;
    }
    if (lstat.isSymbolicLink() || !lstat.isFile())
      continue;
    let hostId = normalizeHostId(fileName);
    if (!hostId) {
      process.stderr.write(
        `[flight-recorder] skipping remote snapshot with invalid filename: ${fileName}
`
      );
      continue;
    }
    if (seenHostIds.has(hostId)) continue;
    seenHostIds.add(hostId), stats.snapshotsDiscovered += 1;
    let prevMeta = db.getRemoteHostMeta(hostId), displayName = options.displayNameOverrides?.get(hostId)?.trim() || prevMeta?.displayName || formatHostLabel(hostId);
    if (lstat.size < SQLITE_MAGIC.length || lstat.size > MAX_SNAPSHOT_FILE_BYTES) {
      let msg = lstat.size > MAX_SNAPSHOT_FILE_BYTES ? `Snapshot exceeds ${Math.round(MAX_SNAPSHOT_FILE_BYTES / 1048576)} MiB limit.` : "Snapshot file is too small to be a valid SQLite database.";
      db.upsertRemoteHost({
        hostId,
        displayName,
        sourceFile: fileName,
        fileSize: lstat.size,
        fileMtimeMs: lstat.mtimeMs,
        lastSyncedAtMs: prevMeta?.lastSyncedAtMs ?? Date.now(),
        conversationCount: prevMeta?.conversationCount ?? 0,
        lastError: msg
      });
      continue;
    }
    if (!(prevMeta !== null && prevMeta.lastError === null && prevMeta.fileSize === lstat.size && Math.abs(prevMeta.fileMtimeMs - lstat.mtimeMs) < 1 && options.forceHostId !== hostId))
      try {
        let res = importSingleSnapshot(
          db,
          hostId,
          displayName,
          fileName,
          fullPath,
          lstat
        );
        stats.snapshotsImported += 1, stats.conversationsImported += res.importedConversations;
      } catch (err) {
        let errMsg = err instanceof Error ? err.message : String(err);
        process.stderr.write(
          `[flight-recorder] failed to import remote snapshot ${fileName}: ${errMsg}
`
        ), db.upsertRemoteHost({
          hostId,
          displayName,
          sourceFile: fileName,
          fileSize: lstat.size,
          fileMtimeMs: lstat.mtimeMs,
          lastSyncedAtMs: prevMeta?.lastSyncedAtMs ?? Date.now(),
          conversationCount: prevMeta?.conversationCount ?? 0,
          lastError: errMsg
        });
      }
  }
  for (let h of existingHosts)
    seenHostIds.has(h.hostId) || (db.deleteRemoteHost(h.hostId), stats.hostsRemoved += 1);
  return stats;
}
async function indexRemoteMirrorToSnapshot(options) {
  let safeHostId = normalizeHostId(options.hostId);
  if (!safeHostId)
    throw new Error(
      `Invalid host ID "${options.hostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").`
    );
  let mirrorGeminiDir = path6.resolve(options.mirrorGeminiDir), mirrorIndexDir = path6.resolve(options.mirrorIndexDir);
  fs8.mkdirSync(mirrorIndexDir, { recursive: !0, mode: 448 });
  let brainRoots = [
    { surface: "antigravity", dir: path6.join(mirrorGeminiDir, "antigravity", "brain") },
    { surface: "cli", dir: path6.join(mirrorGeminiDir, "antigravity-cli", "brain") },
    { surface: "ide", dir: path6.join(mirrorGeminiDir, "antigravity-ide", "brain") }
  ], mirrorDb = new TrackerDatabase(mirrorIndexDir), tmpSnapshotPath = path6.join(
    mirrorIndexDir,
    `.export-${safeHostId}-${process.pid}-${Date.now()}.sqlite`
  );
  try {
    let scanStats = await runScan({
      db: mirrorDb,
      dataDir: mirrorIndexDir,
      brainRoots,
      eventsPath: path6.join(mirrorIndexDir, "__no_events__.jsonl"),
      fetchSidebarTitles: async () => /* @__PURE__ */ new Map(),
      isRemoteMirror: !0,
      remoteHomeDir: options.remoteHomeDir ?? null,
      skipRemoteSnapshotIngest: !0
    }), escapedTmp = tmpSnapshotPath.replace(/'/g, "''");
    if (mirrorDb.db.exec(`VACUUM INTO '${escapedTmp}'`), process.platform !== "win32")
      try {
        fs8.chmodSync(tmpSnapshotPath, 384);
      } catch {
      }
    let bytes = fs8.readFileSync(tmpSnapshotPath);
    if (!isValidSqliteHeader(bytes))
      throw new Error("Exported mirror snapshot is missing SQLite format 3 header.");
    let written = writeRemoteSnapshotFile(
      options.dataDir,
      safeHostId,
      bytes,
      MAX_SNAPSHOT_FILE_BYTES
    ), countRow = mirrorDb.db.prepare("SELECT COUNT(*) AS cnt FROM conversations").get();
    return {
      hostId: safeHostId,
      snapshotPath: written.filePath,
      fileSize: written.fileSize,
      conversationCount: Number(countRow?.cnt ?? 0),
      transcriptsIndexed: scanStats.transcriptsIndexed,
      transcriptsSkipped: scanStats.transcriptsSkipped
    };
  } finally {
    try {
      mirrorDb.close();
    } catch {
    }
    try {
      fs8.existsSync(tmpSnapshotPath) && fs8.unlinkSync(tmpSnapshotPath);
    } catch {
    }
  }
}

// src/server/updateCheck.ts
import fs9 from "node:fs";
import path7 from "node:path";

// src/shared/updateCheck.ts
var SEMVER_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/i;
function parseSemver(raw) {
  let match = SEMVER_RE.exec(raw.trim());
  if (!match) return null;
  let major = Number(match[1]), minor = Number(match[2]), patch = Number(match[3]);
  return !Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch) ? null : {
    major,
    minor,
    patch,
    prerelease: match[4] ?? null
  };
}
function comparePrerelease(a, b) {
  let aParts = a.split("."), bParts = b.split("."), len = Math.max(aParts.length, bParts.length);
  for (let i = 0; i < len; i++) {
    let ap = aParts[i], bp = bParts[i];
    if (ap === void 0) return -1;
    if (bp === void 0) return 1;
    if (ap === bp) continue;
    let aNum = /^\d+$/.test(ap), bNum = /^\d+$/.test(bp);
    if (aNum && bNum) {
      let diff = Number(ap) - Number(bp);
      if (diff !== 0) return diff < 0 ? -1 : 1;
    } else return aNum !== bNum ? aNum ? -1 : 1 : ap < bp ? -1 : 1;
  }
  return 0;
}
function compareSemver(a, b) {
  let pa = parseSemver(a), pb = parseSemver(b);
  return !pa || !pb ? null : pa.major !== pb.major ? pa.major < pb.major ? -1 : 1 : pa.minor !== pb.minor ? pa.minor < pb.minor ? -1 : 1 : pa.patch !== pb.patch ? pa.patch < pb.patch ? -1 : 1 : pa.prerelease === pb.prerelease ? 0 : pa.prerelease === null ? 1 : pb.prerelease === null ? -1 : comparePrerelease(pa.prerelease, pb.prerelease);
}
function buildGitPullCommand(pluginRoot, platform = process.platform) {
  return platform === "win32" ? `git -C "${pluginRoot.replace(/"/g, '\\"')}" pull` : /^[a-zA-Z0-9._/~-]+$/.test(pluginRoot) ? `git -C ${pluginRoot} pull` : `git -C '${pluginRoot.replace(/'/g, "'\\''")}' pull`;
}

// src/server/updateCheck.ts
var FALLBACK_PLUGIN_VERSION = "0.18.0", REPO_URL = "https://github.com/fmedery/antigravity-plugin-flight-recorder", REMOTE_RELEASE_URL = "https://api.github.com/repos/fmedery/antigravity-plugin-flight-recorder/releases/latest", REMOTE_MANIFEST_URL = "https://raw.githubusercontent.com/fmedery/antigravity-plugin-flight-recorder/main/plugin.json", MAX_RESPONSE_BYTES = 131072, DEFAULT_TIMEOUT_MS2 = 5e3, DEFAULT_CACHE_TTL_MS = 3e4, DEFAULT_AUTO_CACHE_TTL_MS = 1440 * 60 * 1e3, DEFAULT_ERROR_BACKOFF_MS = 3600 * 1e3, checkCache = /* @__PURE__ */ new Map(), inFlightChecks = /* @__PURE__ */ new Map();
function readInstalledVersion(pluginRoot) {
  if (!pluginRoot) return FALLBACK_PLUGIN_VERSION;
  try {
    let manifestPath = path7.join(pluginRoot, "plugin.json");
    if (!fs9.existsSync(manifestPath)) return FALLBACK_PLUGIN_VERSION;
    let raw = JSON.parse(fs9.readFileSync(manifestPath, "utf8"));
    if (typeof raw.version == "string" && parseSemver(raw.version))
      return raw.version.trim().replace(/^v/i, "");
  } catch {
  }
  return FALLBACK_PLUGIN_VERSION;
}
function detectInstallMethod(pluginRoot) {
  if (!pluginRoot) return "zip";
  try {
    if (fs9.existsSync(path7.join(pluginRoot, ".git")))
      return "git";
    let dirName = path7.basename(pluginRoot);
    if (/^-?\d{10,}$/.test(dirName))
      return "marketplace";
    for (let marker of [
      ".marketplace",
      ".antigravity-marketplace",
      "install_metadata.json"
    ])
      if (fs9.existsSync(path7.join(pluginRoot, marker)))
        return "marketplace";
    let manifestPath = path7.join(pluginRoot, "plugin.json");
    if (fs9.existsSync(manifestPath)) {
      let raw = JSON.parse(fs9.readFileSync(manifestPath, "utf8"));
      if (typeof raw.source == "string" && /(?:marketplace|antigravity-plugins-)/i.test(raw.source))
        return "marketplace";
    }
    return "zip";
  } catch {
    return "zip";
  }
}
async function readBoundedJson(res) {
  let contentLength = Number(res.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_RESPONSE_BYTES)
    return { ok: !1, message: "Remote manifest exceeded expected size." };
  let rawText = await res.text();
  if (Buffer.byteLength(rawText, "utf8") > MAX_RESPONSE_BYTES)
    return { ok: !1, message: "Remote manifest exceeded expected size." };
  try {
    let parsed = JSON.parse(rawText);
    return !parsed || typeof parsed != "object" || Array.isArray(parsed) ? { ok: !1, message: "Remote manifest did not contain a valid version." } : { ok: !0, data: parsed };
  } catch {
    return { ok: !1, message: "Remote manifest did not contain a valid version." };
  }
}
function sanitizeReleaseUrl(candidate, tagName) {
  return typeof candidate == "string" && candidate.startsWith(`${REPO_URL}/`) ? candidate : `${REPO_URL}/releases/tag/${encodeURIComponent(tagName)}`;
}
async function fetchLatestVersionInfo(fetchImpl, timeoutMs) {
  let relRes = await fetchImpl(REMOTE_RELEASE_URL, {
    headers: {
      "User-Agent": "flight-recorder",
      Accept: "application/vnd.github+json"
    },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (relRes.ok) {
    let body = await readBoundedJson(relRes);
    if (!body.ok) return body;
    let d = body.data;
    if (typeof d.tag_name == "string" && d.draft !== !0 && d.prerelease !== !0 && parseSemver(d.tag_name)) {
      let cleanTag = d.tag_name.trim();
      return {
        ok: !0,
        latestVersion: cleanTag.replace(/^v/i, ""),
        releaseUrl: sanitizeReleaseUrl(d.html_url, cleanTag),
        source: "github_release"
      };
    }
    return { ok: !1, message: "Remote release did not contain a valid version." };
  }
  if (relRes.status === 404 || relRes.status === 403 || relRes.status === 429) {
    let manRes = await fetchImpl(REMOTE_MANIFEST_URL, {
      headers: {
        "User-Agent": "flight-recorder",
        Accept: "application/json"
      },
      signal: AbortSignal.timeout(timeoutMs)
    });
    if (!manRes.ok)
      return { ok: !1, message: `GitHub returned HTTP ${manRes.status}.` };
    let body = await readBoundedJson(manRes);
    if (!body.ok) return body;
    let d = body.data;
    return d.name !== "flight-recorder" || typeof d.version != "string" || !parseSemver(d.version) ? {
      ok: !1,
      message: "Remote manifest did not contain a valid version."
    } : {
      ok: !0,
      latestVersion: d.version.trim().replace(/^v/i, ""),
      releaseUrl: REPO_URL,
      source: "manifest"
    };
  }
  return { ok: !1, message: `GitHub returned HTTP ${relRes.status}.` };
}
async function checkForUpdate(opts = {}) {
  let pluginRoot = opts.pluginRoot ?? null, platform = opts.platform ?? process.platform, fetchImpl = opts.fetchImpl ?? globalThis.fetch, timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS2, force = !!opts.force, store = opts.store, cacheTtlMs = opts.cacheTtlMs !== void 0 ? opts.cacheTtlMs : store ? DEFAULT_AUTO_CACHE_TTL_MS : DEFAULT_CACHE_TTL_MS, errorBackoffMs = opts.errorBackoffMs ?? DEFAULT_ERROR_BACKOFF_MS, nowMs = opts.nowMs ?? Date.now(), currentVersion = readInstalledVersion(pluginRoot), installMethod = detectInstallMethod(pluginRoot), updateCommand = installMethod === "git" && pluginRoot ? buildGitPullCommand(pluginRoot, platform) : null, dismissedVersion = store ? store.getDismissedVersion() : null, baseResult = {
    currentVersion,
    installMethod,
    pluginRoot,
    updateCommand,
    repoUrl: REPO_URL,
    checkedAtMs: nowMs,
    dismissedVersion
  };
  if (!force && store?.isAutoCheckEnabled && !store.isAutoCheckEnabled())
    return {
      ...baseResult,
      status: "disabled",
      latestVersion: null,
      cached: !1
    };
  if (!force && store) {
    if (cacheTtlMs > 0) {
      let cachedEntry = store.getCache();
      if (cachedEntry && parseSemver(cachedEntry.latestVersion) && nowMs >= cachedEntry.checkedAtMs && nowMs - cachedEntry.checkedAtMs < cacheTtlMs) {
        let cmp = compareSemver(currentVersion, cachedEntry.latestVersion);
        if (cmp !== null)
          return {
            ...baseResult,
            status: cmp < 0 ? "update_available" : "up_to_date",
            latestVersion: cachedEntry.latestVersion,
            releaseUrl: cachedEntry.releaseUrl,
            source: cachedEntry.source,
            checkedAtMs: cachedEntry.checkedAtMs,
            cached: !0
          };
      }
    }
    if (errorBackoffMs > 0) {
      let errAt = store.getErrorAtMs();
      if (errAt !== null && nowMs >= errAt && nowMs - errAt < errorBackoffMs)
        return {
          ...baseResult,
          status: "error",
          latestVersion: null,
          checkedAtMs: errAt,
          cached: !0,
          message: "Recent update check failed; retrying later."
        };
    }
  }
  let useMemoryCache = !force && !store && cacheTtlMs > 0 && fetchImpl === globalThis.fetch, cacheKey = `${pluginRoot ?? ""}::${platform}`;
  if (useMemoryCache) {
    let cached = checkCache.get(cacheKey);
    if (cached && nowMs < cached.expiresAtMs)
      return cached.result;
  }
  let inFlightKey = `${pluginRoot ?? ""}::${platform}::${force ? "force" : "auto"}`, existingInFlight = inFlightChecks.get(inFlightKey);
  if (existingInFlight)
    return existingInFlight;
  let promise = (async () => {
    try {
      let fetched = await fetchLatestVersionInfo(fetchImpl, timeoutMs);
      if (!fetched.ok)
        return store && store.saveErrorAtMs(nowMs), {
          ...baseResult,
          status: "error",
          latestVersion: null,
          message: fetched.message,
          cached: !1
        };
      let cmp = compareSemver(currentVersion, fetched.latestVersion);
      if (cmp === null)
        return store && store.saveErrorAtMs(nowMs), {
          ...baseResult,
          status: "error",
          latestVersion: null,
          message: "Unable to compare installed and remote versions.",
          cached: !1
        };
      store && (store.saveCache({
        checkedAtMs: nowMs,
        latestVersion: fetched.latestVersion,
        releaseUrl: fetched.releaseUrl,
        source: fetched.source
      }), store.saveErrorAtMs(null));
      let result = {
        ...baseResult,
        status: cmp < 0 ? "update_available" : "up_to_date",
        latestVersion: fetched.latestVersion,
        releaseUrl: fetched.releaseUrl,
        source: fetched.source,
        cached: !1
      };
      return useMemoryCache && checkCache.set(cacheKey, {
        expiresAtMs: nowMs + cacheTtlMs,
        result
      }), result;
    } catch (err) {
      store && store.saveErrorAtMs(nowMs);
      let name = err instanceof Error ? err.name : "";
      return {
        ...baseResult,
        status: "error",
        latestVersion: null,
        message: name === "TimeoutError" || name === "AbortError" ? "Request timed out." : "Could not reach GitHub (offline or blocked).",
        cached: !1
      };
    } finally {
      inFlightChecks.delete(inFlightKey);
    }
  })();
  return inFlightChecks.set(inFlightKey, promise), promise;
}

// src/server/appService.ts
var timeRangeSchema = external_exports.enum(["5h", "today", "7d", "30d", "all"]).optional(), billingPlanSchema = external_exports.enum(["payg", "google_ai", "enterprise", "free", "pro", "ultra_5x", "ultra_20x"]).transform((val) => normalizeBillingPlanId(val)).optional(), sinceMsSchema = external_exports.number().finite().positive().nullable().optional(), pricingRuleSchema = external_exports.object({
  id: external_exports.string().min(1).max(160),
  pattern: external_exports.string().min(1).max(160),
  label: external_exports.string().min(1).max(160),
  inputPer1M: external_exports.number().finite().min(0).max(1e5),
  cacheReadPer1M: external_exports.number().finite().min(0).max(1e5),
  outputPer1M: external_exports.number().finite().min(0).max(1e5),
  enabled: external_exports.boolean(),
  retired: external_exports.boolean().optional()
}), hostIdSchema = external_exports.string().max(64).optional(), dashboardQueryShape = {
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  skipScan: external_exports.boolean().optional(),
  hostId: hostIdSchema
}, DashboardQuerySchema = external_exports.object(dashboardQueryShape), projectDetailQueryShape = {
  projectPath: external_exports.string().min(1).max(2048),
  hostId: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
}, ProjectDetailQuerySchema = external_exports.object(projectDetailQueryShape), chatDetailQueryShape = {
  conversationId: external_exports.string().min(1).max(256)
}, ChatDetailQuerySchema = external_exports.object(chatDetailQueryShape), rescanQueryShape = {
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  onlyIfChanged: external_exports.boolean().optional(),
  hostId: hostIdSchema
}, RescanQuerySchema = external_exports.object(rescanQueryShape), updatePricingShape = {
  rules: external_exports.array(pricingRuleSchema).max(100),
  billingPlan: billingPlanSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  hostId: hostIdSchema
}, UpdatePricingSchema = external_exports.object(updatePricingShape), assignProjectShape = {
  conversationId: external_exports.string().min(1).max(128),
  projectPath: external_exports.string().max(1024),
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema,
  hostId: hostIdSchema
}, AssignProjectSchema = external_exports.object(assignProjectShape), importRemoteSnapshotShape = {
  hostId: external_exports.string().trim().min(1).max(80),
  displayName: external_exports.string().trim().max(80).optional(),
  sqliteBase64: external_exports.string().min(1).max(45e6),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
}, ImportRemoteSnapshotSchema = external_exports.object(importRemoteSnapshotShape), removeRemoteHostShape = {
  hostId: external_exports.string().trim().min(1).max(80),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
}, RemoveRemoteHostSchema = external_exports.object(removeRemoteHostShape), saveRemoteHostConfigShape = {
  sshTarget: external_exports.string().trim().min(1).max(256),
  hostId: external_exports.string().trim().max(80).optional(),
  mode: external_exports.enum(["auto", "raw", "sqlite"]).optional(),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
}, SaveRemoteHostConfigSchema = external_exports.object(saveRemoteHostConfigShape), deleteRemoteHostConfigShape = {
  hostId: external_exports.string().trim().min(1).max(80),
  hostFilter: hostIdSchema,
  timeRange: timeRangeSchema,
  sinceMs: sinceMsSchema
}, DeleteRemoteHostConfigSchema = external_exports.object(deleteRemoteHostConfigShape), CheckUpdateSchema = external_exports.object({
  force: external_exports.boolean().optional()
}), DismissUpdateSchema = external_exports.object({
  version: external_exports.string().trim().min(1).max(64)
}), UpdatePreferencesSchema = external_exports.object({
  autoUpdateCheckEnabled: external_exports.boolean()
});
function createDbUpdateCheckStore(db) {
  return {
    getCache: () => db.getUpdateCheckCache(),
    saveCache: (entry) => db.saveUpdateCheckCache(entry),
    getErrorAtMs: () => db.getUpdateCheckErrorAtMs(),
    saveErrorAtMs: (tsMs) => db.saveUpdateCheckErrorAtMs(tsMs),
    getDismissedVersion: () => db.getDismissedUpdateVersion(),
    saveDismissedVersion: (version) => db.saveDismissedUpdateVersion(version),
    isAutoCheckEnabled: () => db.getAutoUpdateCheckEnabled()
  };
}
function resolveSyncScriptPath(pluginRoot) {
  return pluginRoot && pluginRoot.trim() ? path8.join(path8.resolve(pluginRoot), "scripts", "sync-remote.mjs") : path8.resolve(import.meta.dirname, "..", "..", "scripts", "sync-remote.mjs");
}
var startConversationShape = {
  prompt: external_exports.string().trim().min(1).max(16e3),
  title: external_exports.string().trim().max(160).optional(),
  sourceConversationId: external_exports.string().trim().max(256).optional(),
  projectPath: external_exports.string().trim().max(2048).optional()
}, StartConversationSchema = external_exports.object(startConversationShape);
function buildOpenDirectoryCommand(dirPath, platform = process.platform) {
  return platform === "darwin" ? { command: "open", args: [dirPath], detached: !1 } : platform === "win32" ? { command: "explorer.exe", args: [dirPath], detached: !0 } : { command: "xdg-open", args: [dirPath], detached: !0 };
}
async function openDirectoryInOs(dirPath, opts = {}) {
  let target = path8.resolve(dirPath);
  try {
    if (!fs10.existsSync(target) || !fs10.statSync(target).isDirectory())
      return { ok: !1, error: `Directory does not exist: ${target}` };
  } catch (err) {
    return {
      ok: !1,
      error: err instanceof Error ? err.message : String(err)
    };
  }
  let platform = opts.platform ?? process.platform, spawnImpl = opts.spawnImpl ?? spawn, timeoutMs = opts.timeoutMs ?? 4e3, { command, args, detached } = buildOpenDirectoryCommand(target, platform);
  return new Promise((resolve) => {
    let settled = !1, finish = (result) => {
      settled || (settled = !0, resolve(result));
    };
    try {
      if (detached) {
        let child2 = spawnImpl(command, args, {
          shell: !1,
          windowsHide: !0,
          stdio: "ignore",
          detached: !0
        });
        child2.once("error", (err) => {
          finish({ ok: !1, error: err.message });
        }), child2.once("spawn", () => {
          try {
            child2.unref();
          } catch {
          }
          finish({ ok: !0 });
        });
        return;
      }
      let child = spawnImpl(command, args, {
        shell: !1,
        windowsHide: !0,
        stdio: ["ignore", "ignore", "pipe"]
      }), stderr = "", timer = setTimeout(() => {
        finish({ ok: !0 });
      }, timeoutMs);
      timer.unref?.(), child.stderr?.on("data", (chunk) => {
        if (Buffer.byteLength(stderr, "utf8") >= 2048) return;
        let text = typeof chunk == "string" ? chunk : chunk.toString("utf8");
        stderr += text.slice(0, 2048);
      }), child.once("error", (err) => {
        clearTimeout(timer), finish({ ok: !1, error: err.message });
      }), child.once("close", (code) => {
        clearTimeout(timer), finish(code === 0 ? { ok: !0 } : {
          ok: !1,
          error: stderr.trim() || `Could not open folder (exit ${code ?? "unknown"}).`
        });
      });
    } catch (err) {
      finish({
        ok: !1,
        error: err instanceof Error ? err.message : String(err)
      });
    }
  });
}
var AppServiceError = class extends Error {
  statusCode;
  constructor(message, statusCode = 400) {
    super(message), this.name = "AppServiceError", this.statusCode = statusCode;
  }
};
function readUiHtml(uiHtmlPath) {
  let overridePath = process.env.FLIGHT_RECORDER_APP_HTML, target = overridePath && overridePath.trim() ? overridePath.trim() : uiHtmlPath;
  if (fs10.existsSync(target)) {
    let html = fs10.readFileSync(target, "utf8");
    if (html.trim().length > 0) return html;
  }
  return `<!doctype html><html><body style="font-family:system-ui;padding:16px"><h3>Flight Recorder</h3><p>UI bundle not found at ${target}. Run <code>npm run build</code>.</p></body></html>`;
}
var BASE64_BODY_RE = /^[A-Za-z0-9+/]*={0,2}$/;
function decodeStrictBase64(raw) {
  let cleaned = raw.replace(/\s+/g, "");
  if (!cleaned || cleaned.length % 4 !== 0 || !BASE64_BODY_RE.test(cleaned))
    throw new AppServiceError("Invalid base64 snapshot payload.", 400);
  return Buffer.from(cleaned, "base64");
}
function createTrackerAppService(ctx) {
  let isStartConversationAvailable = () => !!ctx.createConversation || canUseConversationService(), lastRemoteSyncStatusMtimeMs = getRemoteSyncStatusMtimeMs(ctx.dataDir), attachCapabilities = (dashboard) => {
    let syncStatuses = loadRemoteSyncStatuses(ctx.dataDir), remoteHosts = (dashboard.remoteHosts ?? []).map((rh) => {
      let st = syncStatuses[rh.hostId];
      return rh.lastError ? {
        ...rh,
        syncStatus: "error",
        lastCheckedAtMs: st?.checkedAtMs ?? rh.lastSyncedAtMs
      } : st && (st.status === "unreachable" || st.status === "error") ? {
        ...rh,
        syncStatus: st.status,
        lastError: st.message ?? rh.lastError,
        lastCheckedAtMs: st.checkedAtMs
      } : st && st.status === "ok" ? {
        ...rh,
        syncStatus: "ok",
        lastCheckedAtMs: st.checkedAtMs
      } : {
        ...rh,
        syncStatus: null,
        lastCheckedAtMs: null
      };
    }), availableHosts = (dashboard.availableHosts ?? []).map((ah) => {
      if (!isRemoteHost(ah.hostId)) return ah;
      let st = syncStatuses[ah.hostId];
      return ah.lastError ? {
        ...ah,
        syncStatus: "error",
        lastCheckedAtMs: st?.checkedAtMs ?? ah.lastSyncedAtMs ?? null
      } : st && (st.status === "unreachable" || st.status === "error") ? {
        ...ah,
        syncStatus: st.status,
        lastError: st.message ?? ah.lastError ?? null,
        lastCheckedAtMs: st.checkedAtMs
      } : st && st.status === "ok" ? {
        ...ah,
        syncStatus: "ok",
        lastCheckedAtMs: st.checkedAtMs
      } : {
        ...ah,
        syncStatus: null,
        lastCheckedAtMs: null
      };
    });
    return {
      ...dashboard,
      remoteHosts,
      availableHosts,
      canStartConversation: isStartConversationAvailable(),
      remotesDir: getRemotesDir(ctx.dataDir),
      savedRemoteHosts: loadSavedRemoteHostConfigs(ctx.dataDir),
      remoteSyncStatuses: syncStatuses,
      syncScriptPath: resolveSyncScriptPath(ctx.pluginRoot),
      autoUpdateCheckEnabled: ctx.db.getAutoUpdateCheckEnabled()
    };
  }, scanNow = async () => runScan({
    db: ctx.db,
    dataDir: ctx.dataDir,
    brainRoots: ctx.brainRoots,
    eventsPath: ctx.eventsPath,
    fetchSidebarTitles: ctx.fetchSidebarTitles
  });
  return {
    scanNow,
    async getDashboardData(input = {}) {
      return input.skipScan || await scanNow(), attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      );
    },
    async getProjectDetail(input) {
      let detail = buildProjectDetail(ctx.db, input.projectPath, {
        preset: input.timeRange,
        sinceMs: input.sinceMs,
        hostId: input.hostId
      });
      if (detail || (await scanNow(), detail = buildProjectDetail(ctx.db, input.projectPath, {
        preset: input.timeRange,
        sinceMs: input.sinceMs,
        hostId: input.hostId
      })), !detail)
        throw new AppServiceError(`Project not found: ${input.projectPath}`, 404);
      return detail;
    },
    async getChatDetail(input) {
      let detail = buildConversationDetail(ctx.db, input.conversationId);
      if (detail || (await scanNow(), detail = buildConversationDetail(ctx.db, input.conversationId)), !detail)
        throw new AppServiceError(
          `Conversation not found: ${input.conversationId}`,
          404
        );
      return detail;
    },
    async rescanAll(input = {}) {
      let stats = await scanNow(), scannedAtMs = Date.now(), currentStatusMtimeMs = getRemoteSyncStatusMtimeMs(ctx.dataDir), statusChanged = currentStatusMtimeMs !== lastRemoteSyncStatusMtimeMs;
      lastRemoteSyncStatusMtimeMs = currentStatusMtimeMs;
      let changed = stats.transcriptsIndexed > 0 || stats.hookEventsIngested > 0 || (stats.titlesUpdated ?? 0) > 0 || (stats.projectsUpdated ?? 0) > 0 || (stats.runStatusUpdated ?? 0) > 0 || (stats.lifecycleStatusUpdated ?? 0) > 0 || (stats.remoteSnapshotsImported ?? 0) > 0 || (stats.remoteHostsRemoved ?? 0) > 0 || statusChanged;
      if (input.onlyIfChanged && !changed)
        return {
          stats,
          changed: !1,
          scannedAtMs
        };
      let dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      );
      return {
        stats,
        changed,
        scannedAtMs,
        dashboard
      };
    },
    async updatePricing(input) {
      return input.billingPlan && ctx.db.saveBillingPlan(input.billingPlan), ctx.db.savePricingRules(input.rules), { dashboard: attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      ) };
    },
    async assignProject(input) {
      ctx.db.setProjectOverride(
        input.conversationId,
        input.projectPath.trim() || "Unassigned"
      );
      let dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostId
        })
      ), chatDetail = buildConversationDetail(ctx.db, input.conversationId);
      return {
        dashboard,
        chatDetail
      };
    },
    async checkUpdate(input) {
      return checkForUpdate({
        pluginRoot: ctx.pluginRoot,
        force: !!input?.force,
        store: createDbUpdateCheckStore(ctx.db)
      });
    },
    async dismissUpdate(input) {
      return ctx.db.saveDismissedUpdateVersion(input.version), { ok: !0, dismissedVersion: input.version };
    },
    async setUpdatePreferences(input) {
      return ctx.db.saveAutoUpdateCheckEnabled(input.autoUpdateCheckEnabled), { ok: !0, autoUpdateCheckEnabled: input.autoUpdateCheckEnabled };
    },
    async startConversation(input) {
      if (!isStartConversationAvailable())
        throw new AppServiceError(
          "Starting a new conversation is unavailable outside Antigravity.",
          503
        );
      let lookupConvId = input.sourceConversationId?.trim() || "", isLookupRemote = !1;
      if (lookupConvId) {
        let rec = ctx.db.getConversationRecord(lookupConvId);
        rec && isRemoteHost(rec.hostId) && (isLookupRemote = !0);
      } else if (input.projectPath && !isVirtualProjectPath(input.projectPath)) {
        let targetPath = input.projectPath.trim();
        lookupConvId = ctx.db.getAllConversationRecords().filter(
          (r) => r.projectPath === targetPath && (!r.hostId || r.hostId === LOCAL_HOST_ID)
        ).sort((a, b) => {
          let aRoot = a.parentConversationId ? 0 : 1, bRoot = b.parentConversationId ? 0 : 1;
          return aRoot !== bRoot ? bRoot - aRoot : b.endedAtMs - a.endedAtMs;
        })[0]?.conversationId ?? "";
      }
      let projectMeta = null;
      if (lookupConvId && !isLookupRemote)
        try {
          projectMeta = await (ctx.fetchConversationMeta ?? fetchConversationProjectMeta)(lookupConvId);
        } catch {
          projectMeta = null;
        }
      try {
        let created = await (ctx.createConversation ?? createAntigravityConversation)({
          prompt: input.prompt,
          title: input.title,
          projectId: projectMeta?.projectId,
          environmentId: projectMeta?.environmentId,
          tags: ["flight-recorder"]
        });
        return {
          ok: !0,
          conversationId: created.conversationId,
          title: created.title
        };
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          502
        );
      }
    },
    async importRemoteSnapshot(input) {
      let safeHostId = normalizeHostId(input.hostId);
      if (!safeHostId)
        throw new AppServiceError(
          `Invalid host ID "${input.hostId}". Use letters, numbers, dots, underscores, or hyphens (not "local" or "all").`,
          400
        );
      let bytes = decodeStrictBase64(input.sqliteBase64);
      if (bytes.length > MAX_UPLOAD_DECODED_BYTES)
        throw new AppServiceError(
          `Snapshot exceeds the ${Math.round(MAX_UPLOAD_DECODED_BYTES / (1024 * 1024))} MiB upload limit. Use scripts/sync-remote.mjs or scp instead.`,
          400
        );
      if (!isValidSqliteHeader(bytes))
        throw new AppServiceError(
          "File is not a valid SQLite database (missing SQLite format 3 header).",
          400
        );
      try {
        writeRemoteSnapshotFile(ctx.dataDir, safeHostId, bytes);
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          400
        );
      }
      let displayNameOverrides = /* @__PURE__ */ new Map();
      displayNameOverrides.set(
        safeHostId,
        formatHostLabel(safeHostId, input.displayName)
      );
      let scanStats = ingestRemoteSnapshots(ctx.db, ctx.dataDir, {
        forceHostId: safeHostId,
        displayNameOverrides
      }), hostInfo = ctx.db.getRemoteHosts().find((h) => h.hostId === safeHostId);
      if (!hostInfo || hostInfo.lastError) {
        let msg = hostInfo?.lastError ?? "Failed to import remote snapshot.";
        removeRemoteSnapshotFile(ctx.dataDir, safeHostId);
        try {
          ctx.db.deleteRemoteHost(safeHostId);
        } catch {
        }
        throw new AppServiceError(msg, 400);
      }
      let dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostFilter
        })
      );
      return {
        host: hostInfo,
        importedCount: scanStats.conversationsImported,
        dashboard
      };
    },
    async removeRemoteHost(input) {
      let safeHostId = normalizeHostId(input.hostId);
      if (!safeHostId)
        throw new AppServiceError(
          `Invalid remote host ID "${input.hostId}".`,
          400
        );
      removeRemoteSnapshotFile(ctx.dataDir, safeHostId), ctx.db.deleteRemoteHost(safeHostId), loadSavedRemoteHostConfigs(ctx.dataDir).some(
        (h) => h.hostId === safeHostId
      ) || deleteRemoteSyncStatus(ctx.dataDir, safeHostId);
      let nextHostFilter = input.hostFilter === safeHostId ? "all" : input.hostFilter, dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: nextHostFilter
        })
      );
      return {
        removedHostId: safeHostId,
        dashboard
      };
    },
    async saveRemoteHostConfig(input) {
      let saved;
      try {
        saved = saveRemoteHostConfig(ctx.dataDir, {
          sshTarget: input.sshTarget,
          hostId: input.hostId,
          mode: input.mode ?? "raw"
        }).saved;
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          400
        );
      }
      let dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostFilter
        })
      );
      return { saved, dashboard };
    },
    async deleteRemoteHostConfig(input) {
      let safeHostId = normalizeHostId(input.hostId);
      if (!safeHostId)
        throw new AppServiceError(
          `Invalid remote host ID "${input.hostId}".`,
          400
        );
      try {
        deleteRemoteHostConfig(ctx.dataDir, safeHostId);
      } catch (err) {
        throw new AppServiceError(
          err instanceof Error ? err.message : String(err),
          400
        );
      }
      deleteRemoteSyncStatus(ctx.dataDir, safeHostId);
      let dashboard = attachCapabilities(
        buildDashboardData(ctx.db, {
          preset: input.timeRange,
          sinceMs: input.sinceMs,
          hostId: input.hostFilter
        })
      );
      return {
        removedHostId: safeHostId,
        dashboard
      };
    },
    async openRemotesDir() {
      let remotesDir = getRemotesDir(ctx.dataDir);
      try {
        fs10.mkdirSync(remotesDir, { recursive: !0, mode: 448 });
      } catch (err) {
        return {
          ok: !1,
          path: remotesDir,
          error: err instanceof Error ? err.message : String(err)
        };
      }
      let res = await (ctx.openDirectory ? ctx.openDirectory(remotesDir) : openDirectoryInOs(remotesDir));
      return {
        ok: res.ok,
        path: remotesDir,
        ...res.error ? { error: res.error } : {}
      };
    }
  };
}

// src/server/dataDir.ts
import fs11 from "node:fs";
import { createRequire as createRequire4 } from "node:module";
import os4 from "node:os";
import path9 from "node:path";
var CANONICAL_DATA_DIR_NAME = "flight-recorder", UNEXPANDED_TEMPLATE_RE = /\$\{[A-Za-z0-9_.:-]+\}/, DEFAULT_LOCK_STALE_MS = 3e4, DEFAULT_LOCK_WAIT_TIMEOUT_MS = 3e3, LOCK_POLL_INTERVAL_MS = 50;
function loadDatabaseSync4() {
  let req = createRequire4(import.meta.url), origEmit = process.emitWarning;
  process.emitWarning = ((warning, ...args) => {
    let msg = typeof warning == "string" ? warning : warning?.message ?? "";
    if (!((typeof args[0] == "string" ? args[0] : args[0]?.type ?? warning?.name ?? "") === "ExperimentalWarning" && /sqlite/i.test(msg)))
      return origEmit.call(process, warning, ...args);
  });
  try {
    return req("node:sqlite").DatabaseSync;
  } finally {
    process.emitWarning = origEmit;
  }
}
function isValidExpandedPath(raw) {
  if (typeof raw != "string") return !1;
  let trimmed = raw.trim();
  return !(!trimmed || UNEXPANDED_TEMPLATE_RE.test(trimmed));
}
function parseCliDataDir(argv) {
  for (let i = 0; i < argv.length; i++) {
    let arg = argv[i];
    if (arg.startsWith("--data-dir=")) {
      let val = arg.slice(11).trim();
      if (isValidExpandedPath(val)) return val;
    } else if (arg === "--data-dir" && argv[i + 1]) {
      let val = argv[i + 1].trim();
      if (isValidExpandedPath(val)) return val;
    }
  }
  return null;
}
function getOsUserDataDir(options = {}) {
  let platform = options.platform ?? process.platform, env = options.env ?? process.env, homeDir = options.homeDir ?? os4.homedir();
  if (platform === "darwin")
    return path9.posix.join(
      homeDir,
      "Library",
      "Application Support",
      CANONICAL_DATA_DIR_NAME
    );
  if (platform === "win32") {
    let baseDir2 = isValidExpandedPath(env.LOCALAPPDATA) ? env.LOCALAPPDATA.trim() : path9.win32.join(homeDir, "AppData", "Local");
    return path9.win32.join(baseDir2, CANONICAL_DATA_DIR_NAME);
  }
  let rawXdg = env.XDG_DATA_HOME, baseDir = isValidExpandedPath(rawXdg) && path9.posix.isAbsolute(rawXdg.trim()) ? rawXdg.trim() : path9.posix.join(homeDir, ".local", "share");
  return path9.posix.join(baseDir, CANONICAL_DATA_DIR_NAME);
}
function resolveDataDirWithMeta(options = {}) {
  let argv = options.argv ?? [], env = options.env ?? process.env, cliDir = parseCliDataDir(argv);
  return cliDir ? { dataDir: cliDir, source: "cli" } : isValidExpandedPath(env.FLIGHT_RECORDER_DATA_DIR) ? {
    dataDir: env.FLIGHT_RECORDER_DATA_DIR.trim(),
    source: "env"
  } : {
    dataDir: getOsUserDataDir({
      platform: options.platform,
      homeDir: options.homeDir,
      env
    }),
    source: "os_default"
  };
}
function normalizeComparisonPath(p) {
  let resolved = path9.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}
function deriveAppDataRootFromSidecarDir(sidecarDataDir) {
  let idx = sidecarDataDir.replace(/\\/g, "/").lastIndexOf("/sidecar_data/");
  return idx <= 0 ? null : sidecarDataDir.slice(0, idx);
}
function discoverLegacyDataDirs(options = {}) {
  let env = options.env ?? process.env, homeDir = options.homeDir ?? os4.homedir(), pluginNames = [
    CANONICAL_DATA_DIR_NAME,
    "antigravity-plugin-flight-recorder",
    "antigravity-plugin-tracker"
  ];
  if (options.pluginRoot) {
    let base = path9.basename(options.pluginRoot).trim();
    base && !pluginNames.includes(base) && pluginNames.push(base);
  }
  let rawCandidates = [];
  if (isValidExpandedPath(env.PLUGIN_DATA) && rawCandidates.push(env.PLUGIN_DATA.trim()), isValidExpandedPath(env.ANTIGRAVITY_EXECUTABLE_DATA_DIR)) {
    let sidecarExecDir = env.ANTIGRAVITY_EXECUTABLE_DATA_DIR.trim();
    rawCandidates.push(sidecarExecDir);
    let appDataRoot = deriveAppDataRootFromSidecarDir(sidecarExecDir);
    if (appDataRoot)
      for (let name of pluginNames)
        rawCandidates.push(path9.join(appDataRoot, "plugin_data", name));
  }
  for (let name of pluginNames)
    rawCandidates.push(
      path9.join(homeDir, ".gemini", "antigravity", "plugin_data", name)
    );
  for (let name of pluginNames)
    rawCandidates.push(
      path9.join(
        homeDir,
        ".gemini",
        "antigravity",
        "sidecar_data",
        name,
        "dashboard",
        "data"
      )
    );
  if (rawCandidates.push(path9.join(homeDir, ".gemini", "flight-recorder-data")), options.extraDirs)
    for (let extra of options.extraDirs)
      isValidExpandedPath(extra) && rawCandidates.push(extra.trim());
  let excludedNorm = options.excludeDir ? normalizeComparisonPath(options.excludeDir) : null, seen = /* @__PURE__ */ new Set(), result = [];
  for (let candidate of rawCandidates) {
    let resolved = path9.resolve(candidate), key = normalizeComparisonPath(resolved);
    excludedNorm && key === excludedNorm || seen.has(key) || (seen.add(key), result.push(resolved));
  }
  return result;
}
function getFileMtimeMs(filePath) {
  try {
    if (!fs11.existsSync(filePath)) return 0;
    let st = fs11.statSync(filePath);
    return st.isFile() ? st.mtimeMs : 0;
  } catch {
    return 0;
  }
}
function selectBestLegacySource(candidates) {
  let bestDbDir = null, bestDbMtime = 0, bestEventsDir = null, bestEventsMtime = 0;
  for (let dir of candidates) {
    let dbPath = path9.join(dir, "tracker.sqlite"), walPath = `${dbPath}-wal`, dbMtime = getFileMtimeMs(dbPath);
    if (dbMtime > 0) {
      let effectiveDbMtime = Math.max(dbMtime, getFileMtimeMs(walPath));
      effectiveDbMtime > bestDbMtime && (bestDbMtime = effectiveDbMtime, bestDbDir = dir);
    }
    let eventsMtime = getFileMtimeMs(path9.join(dir, "events.jsonl"));
    eventsMtime > 0 && eventsMtime > bestEventsMtime && (bestEventsMtime = eventsMtime, bestEventsDir = dir);
  }
  return bestDbDir ? {
    dir: bestDbDir,
    hasDb: !0,
    hasEvents: getFileMtimeMs(path9.join(bestDbDir, "events.jsonl")) > 0
  } : bestEventsDir ? {
    dir: bestEventsDir,
    hasDb: !1,
    hasEvents: !0
  } : null;
}
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}
function tryAcquireMigrationLock(lockPath, lockStaleMs, lockWaitTimeoutMs) {
  let deadline = Date.now() + lockWaitTimeoutMs;
  for (; ; )
    try {
      let fd = fs11.openSync(lockPath, "wx", 384);
      try {
        fs11.writeFileSync(fd, `${process.pid}
`, "utf8");
      } finally {
        fs11.closeSync(fd);
      }
      return !0;
    } catch (err) {
      if ((err && typeof err == "object" ? err.code : void 0) !== "EEXIST")
        throw err;
      try {
        let st = fs11.statSync(lockPath);
        if (Date.now() - st.mtimeMs > lockStaleMs) {
          fs11.rmSync(lockPath, { force: !0 });
          continue;
        }
      } catch {
        continue;
      }
      if (Date.now() >= deadline)
        return !1;
      sleepSync(LOCK_POLL_INTERVAL_MS);
    }
}
function tightenPosixMode(targetPath, mode) {
  if (process.platform !== "win32")
    try {
      fs11.existsSync(targetPath) && fs11.chmodSync(targetPath, mode);
    } catch {
    }
}
function atomicReplaceFile(srcPath, destPath) {
  try {
    fs11.renameSync(srcPath, destPath);
  } catch (err) {
    if ((err && typeof err == "object" ? err.code : void 0) === "EXDEV") {
      fs11.copyFileSync(srcPath, destPath), fs11.rmSync(srcPath, { force: !0 });
      return;
    }
    throw err;
  }
}
function migrateLegacyDataDirIfNeeded(targetDataDir, options = {}) {
  let resolvedTarget = path9.resolve(targetDataDir), targetDbPath = path9.join(resolvedTarget, "tracker.sqlite"), targetEventsPath = path9.join(resolvedTarget, "events.jsonl");
  try {
    if (fs11.mkdirSync(resolvedTarget, { recursive: !0, mode: 448 }), tightenPosixMode(resolvedTarget, 448), fs11.existsSync(targetDbPath))
      return {
        migrated: !1,
        sourceDir: null,
        copiedDb: !1,
        copiedEvents: !1,
        reason: "already_exists"
      };
    let lockPath = path9.join(resolvedTarget, ".migration.lock"), lockStaleMs = options.lockStaleMs ?? DEFAULT_LOCK_STALE_MS, lockWaitTimeoutMs = options.lockWaitTimeoutMs ?? DEFAULT_LOCK_WAIT_TIMEOUT_MS;
    if (!tryAcquireMigrationLock(lockPath, lockStaleMs, lockWaitTimeoutMs))
      return {
        migrated: !1,
        sourceDir: null,
        copiedDb: !1,
        copiedEvents: !1,
        reason: "lock_timeout"
      };
    let stageDir = path9.join(
      resolvedTarget,
      `.migration-stage-${process.pid}-${Date.now()}`
    ), sourceDir = null;
    try {
      if (fs11.existsSync(targetDbPath))
        return {
          migrated: !1,
          sourceDir: null,
          copiedDb: !1,
          copiedEvents: !1,
          reason: "already_exists"
        };
      let excludedNorm = normalizeComparisonPath(resolvedTarget), candidates = options.legacyCandidateDirs ? Array.from(
        new Set(
          options.legacyCandidateDirs.filter((d) => isValidExpandedPath(d)).map((d) => path9.resolve(d.trim())).filter((d) => normalizeComparisonPath(d) !== excludedNorm)
        )
      ) : discoverLegacyDataDirs({
        env: options.env,
        pluginRoot: options.pluginRoot,
        homeDir: options.homeDir,
        excludeDir: resolvedTarget
      }), best = selectBestLegacySource(candidates);
      if (!best)
        return {
          migrated: !1,
          sourceDir: null,
          copiedDb: !1,
          copiedEvents: !1,
          reason: "no_legacy_data"
        };
      sourceDir = best.dir;
      let legacyDbPath = path9.join(sourceDir, "tracker.sqlite"), legacyEventsPath = path9.join(sourceDir, "events.jsonl");
      fs11.mkdirSync(stageDir, { recursive: !0, mode: 448 });
      let stagedDbPath = path9.join(stageDir, "tracker.sqlite"), copiedDb = !1;
      if (best.hasDb) {
        fs11.copyFileSync(legacyDbPath, stagedDbPath);
        for (let suffix of ["-wal", "-shm"]) {
          let sidecarSrc = `${legacyDbPath}${suffix}`;
          fs11.existsSync(sidecarSrc) && fs11.copyFileSync(sidecarSrc, `${stagedDbPath}${suffix}`);
        }
        let DatabaseSync4 = loadDatabaseSync4(), stagedDb = new DatabaseSync4(stagedDbPath);
        try {
          stagedDb.exec("PRAGMA busy_timeout = 5000;");
          let qcRow = stagedDb.prepare("PRAGMA quick_check;").get(), qcVal = qcRow ? Object.values(qcRow)[0] : null;
          if (qcVal !== "ok")
            throw new Error(
              `Legacy SQLite integrity check returned ${String(qcVal ?? "unknown")}`
            );
          if (best.hasEvents && !!stagedDb.prepare(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'indexed_files'"
          ).get() && stagedDb.prepare("SELECT path FROM indexed_files WHERE path = ?").get(legacyEventsPath)) {
            stagedDb.exec("BEGIN");
            try {
              stagedDb.prepare("DELETE FROM indexed_files WHERE path = ?").run(targetEventsPath), stagedDb.prepare("UPDATE indexed_files SET path = ? WHERE path = ?").run(targetEventsPath, legacyEventsPath), stagedDb.exec("COMMIT");
            } catch (err) {
              throw stagedDb.exec("ROLLBACK"), err;
            }
          }
          stagedDb.exec("PRAGMA wal_checkpoint(TRUNCATE);"), stagedDb.exec("PRAGMA journal_mode = DELETE;");
        } finally {
          try {
            stagedDb.close();
          } catch {
          }
        }
        tightenPosixMode(stagedDbPath, 384), copiedDb = !0;
      }
      let copiedEvents = !1, stagedEventsPath = path9.join(stageDir, "events.jsonl");
      if (best.hasEvents) {
        let legacyBuf = fs11.readFileSync(legacyEventsPath);
        if (fs11.existsSync(targetEventsPath)) {
          let existingTargetBuf = fs11.readFileSync(targetEventsPath), mergedBuf = legacyBuf.length > 0 && existingTargetBuf.length > 0 && legacyBuf[legacyBuf.length - 1] !== 10 ? Buffer.concat([legacyBuf, Buffer.from(`
`, "utf8"), existingTargetBuf]) : Buffer.concat([legacyBuf, existingTargetBuf]);
          fs11.writeFileSync(stagedEventsPath, mergedBuf, { mode: 384 });
        } else
          fs11.writeFileSync(stagedEventsPath, legacyBuf, { mode: 384 });
        tightenPosixMode(stagedEventsPath, 384), copiedEvents = !0;
      }
      return copiedDb && (atomicReplaceFile(stagedDbPath, targetDbPath), tightenPosixMode(targetDbPath, 384)), copiedEvents && (atomicReplaceFile(stagedEventsPath, targetEventsPath), tightenPosixMode(targetEventsPath, 384)), {
        migrated: copiedDb || copiedEvents,
        sourceDir,
        copiedDb,
        copiedEvents,
        reason: copiedDb || copiedEvents ? "migrated" : "no_legacy_data"
      };
    } catch (err) {
      return {
        migrated: !1,
        sourceDir,
        copiedDb: !1,
        copiedEvents: !1,
        reason: "error",
        errorMessage: err instanceof Error ? err.message : String(err)
      };
    } finally {
      try {
        fs11.rmSync(stageDir, { recursive: !0, force: !0 });
      } catch {
      }
      try {
        fs11.rmSync(lockPath, { force: !0 });
      } catch {
      }
    }
  } catch (err) {
    return {
      migrated: !1,
      sourceDir: null,
      copiedDb: !1,
      copiedEvents: !1,
      reason: "error",
      errorMessage: err instanceof Error ? err.message : String(err)
    };
  }
}
function resolveAndPrepareDataDir(options = {}) {
  let { dataDir, source } = resolveDataDirWithMeta(options);
  if (source === "os_default") {
    let prefix = options.logPrefix ?? "[flight-recorder]", migration = migrateLegacyDataDirIfNeeded(dataDir, {
      env: options.env,
      pluginRoot: options.pluginRoot,
      homeDir: options.homeDir
    });
    migration.migrated ? process.stderr.write(
      `${prefix} migrated legacy data from ${migration.sourceDir} to ${dataDir}
`
    ) : migration.reason === "error" && process.stderr.write(
      `${prefix} legacy data migration warning: ${migration.errorMessage ?? "unknown error"}
`
    );
  }
  return dataDir;
}

// src/server/hostTheme.ts
import fs12 from "node:fs";
import os5 from "node:os";
import path10 from "node:path";
var BUILT_IN_THEMES = {
  light: {
    "Default Light": { background: "#F9F9F9", foreground: "#101010", primary: "#007acc" },
    "Legacy Light": { background: "#F9F9F9", foreground: "#101010", primary: "#007acc" },
    "Onyx Light": { background: "#FFFFFF", foreground: "#0A0A0C", primary: "#2F75C3" },
    Catppuccin: { background: "#EAECF0", foreground: "#4C4F69", primary: "#8839EF" },
    "Catppuccin Latte": { background: "#EFF1F5", foreground: "#4C4F69", primary: "#8839EF" },
    "Gruvbox Material": { background: "#f9f5d7", foreground: "#4f3829", primary: "#c35e0a" },
    "One Light": { background: "#F5F5F5", foreground: "#383A42", primary: "#4078F2" },
    "Solarized Light": { background: "#FAF4E5", foreground: "#435155", primary: "#CB4B16" }
  },
  dark: {
    "Default Dark": { background: "#101010", foreground: "#cccccc", primary: "#007acc" },
    "Legacy Dark": { background: "#101010", foreground: "#cccccc", primary: "#007acc" },
    "Onyx Dark": { background: "#070708", foreground: "#FFFFFF", primary: "#2F71E3" },
    Catppuccin: { background: "#24273A", foreground: "#CAD3F5", primary: "#C6A0F6" },
    "Catppuccin Macchiato": { background: "#24273A", foreground: "#CAD3F5", primary: "#C6A0F6" },
    "Catppuccin Mocha": { background: "#1E1E2E", foreground: "#CDD6F4", primary: "#CBA6F7" },
    Dracula: { background: "#282A36", foreground: "#F8F8F2", primary: "#BD93F9" },
    "Gruvbox Material": { background: "#141617", foreground: "#d4be98", primary: "#e78a4e" },
    Monokai: { background: "#272822", foreground: "#F8F8F2", primary: "#F92672" },
    Nord: { background: "#2E3440", foreground: "#D8DEE9", primary: "#88C0D0" },
    "One Dark Pro": { background: "#282C34", foreground: "#ABB2BF", primary: "#61AFEF" },
    "Tokyo Night": { background: "#1A1B26", foreground: "#A9B1D6", primary: "#7AA2F7" },
    "Solarized Dark": { background: "#002B36", foreground: "#93A1A1", primary: "#268BD2" },
    Vesper: { background: "#101010", foreground: "#FFFFFF", primary: "#FFC799" }
  }
};
function defaultAppStoragePath(platform = process.platform, homeDir = os5.homedir(), env = process.env) {
  if (platform === "darwin")
    return path10.join(
      homeDir,
      "Library",
      "Application Support",
      "Antigravity",
      "app_storage.json"
    );
  if (platform === "win32") {
    let appData = env.APPDATA || path10.join(homeDir, "AppData", "Roaming");
    return path10.join(appData, "Antigravity", "app_storage.json");
  }
  let xdg = env.XDG_CONFIG_HOME || path10.join(homeDir, ".config");
  return path10.join(xdg, "Antigravity", "app_storage.json");
}
function readJsonFileSafe(filePath) {
  try {
    if (!fs12.existsSync(filePath)) return null;
    let raw = fs12.readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""), parsed = JSON.parse(raw);
    if (parsed && typeof parsed == "object" && !Array.isArray(parsed))
      return parsed;
  } catch {
  }
  return null;
}
function isSafeCssColor(val) {
  if (typeof val != "string") return !1;
  let trimmed = val.trim();
  return !trimmed || trimmed.length > 64 ? !1 : /^(?:#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla|oklch)\([0-9a-z.,%/\s+-]+\))$/i.test(
    trimmed
  );
}
function findPluginThemeSeeds(themes, mode, presetName) {
  if (!Array.isArray(themes) || !presetName) return null;
  let targetLower = presetName.toLowerCase();
  for (let item of themes) {
    if (!item || typeof item != "object") continue;
    let obj = item;
    if ((obj.mode === "light" ? "light" : "dark") !== mode || String(obj.label || obj.id || "").trim().toLowerCase() !== targetLower) continue;
    let seeds = obj.seeds;
    if (seeds && isSafeCssColor(seeds.background)) {
      let fg = isSafeCssColor(seeds.foregroundOverride) && seeds.foregroundOverride || isSafeCssColor(seeds.foreground) && seeds.foreground || (mode === "dark" ? "#F3F4F6" : "#111827"), pri = isSafeCssColor(seeds.primary) && seeds.primary || (mode === "dark" ? "#60A5FA" : "#2563EB");
      return {
        background: seeds.background.trim(),
        foreground: fg.trim(),
        primary: pri.trim()
      };
    }
  }
  return null;
}
function lookupBuiltInSeeds(mode, presetName) {
  if (!presetName) return null;
  let table = BUILT_IN_THEMES[mode];
  if (table[presetName]) return table[presetName];
  let lower = presetName.toLowerCase();
  for (let [k, v] of Object.entries(table))
    if (k.toLowerCase() === lower) return v;
  return null;
}
function parseHexLuminance(raw) {
  let hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw.trim());
  if (!hex) return null;
  let h = hex[1], r = h.length === 3 ? parseInt(h[0] + h[0], 16) : parseInt(h.slice(0, 2), 16), g = h.length === 3 ? parseInt(h[1] + h[1], 16) : parseInt(h.slice(2, 4), 16), b = h.length === 3 ? parseInt(h[2] + h[2], 16) : parseInt(h.slice(4, 6), 16), lin = [r, g, b].map((v) => {
    let n = v / 255;
    return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
function buildCssVariablesFromSeeds(mode, seeds, highContrast) {
  let isDark = mode === "dark", bg = seeds.background, fg = seeds.foreground, primary = seeds.primary, cardPct = isDark ? highContrast ? "7%" : "5%" : "0%", tertiaryPct = isDark ? highContrast ? "14%" : "10%" : highContrast ? "8%" : "6%", borderPrimaryPct = highContrast ? "24%" : "16%", borderSecondaryPct = highContrast ? "14%" : "10%", bgSecondary = isDark ? `color-mix(in oklab, ${fg} ${cardPct}, ${bg})` : `color-mix(in oklab, ${fg} 3%, ${bg})`, bgTertiary = `color-mix(in oklab, ${fg} ${tertiaryPct}, ${bg})`, txtSecondary = `color-mix(in oklab, ${fg} ${isDark ? "76%" : "72%"}, ${bg})`, txtTertiary = `color-mix(in oklab, ${fg} ${isDark ? "56%" : "54%"}, ${bg})`, bdrPrimary = `color-mix(in oklab, ${fg} ${borderPrimaryPct}, ${bg})`, bdrSecondary = `color-mix(in oklab, ${fg} ${borderSecondaryPct}, ${bg})`, primaryLum = parseHexLuminance(primary), onPrimary = primaryLum !== null && primaryLum > 0.17913 ? "#111317" : "#ffffff";
  return {
    "--color-background-primary": bg,
    "--color-background-secondary": bgSecondary,
    "--color-background-tertiary": bgTertiary,
    "--color-text-primary": fg,
    "--color-text-secondary": txtSecondary,
    "--color-text-tertiary": txtTertiary,
    "--color-border-primary": bdrPrimary,
    "--color-border-secondary": bdrSecondary,
    "--color-ring-primary": primary,
    "--color-on-primary": onPrimary
  };
}
function resolvePaletteForMode(mode, userSettings, storage, highContrast) {
  let storageKey = mode === "light" ? "theme-preset-light" : "theme-preset-dark", storagePreset = typeof storage?.[storageKey] == "string" ? storage[storageKey].trim() : "", rawPreset = typeof userSettings.preset == "string" && userSettings.preset.trim() || (mode === "light" ? typeof userSettings.themePresetLight == "string" && userSettings.themePresetLight.trim() || typeof userSettings["theme-preset-light"] == "string" && userSettings["theme-preset-light"].trim() || storagePreset : typeof userSettings.themePresetDark == "string" && userSettings.themePresetDark.trim() || typeof userSettings["theme-preset-dark"] == "string" && userSettings["theme-preset-dark"].trim() || storagePreset) || "", presetName = rawPreset === "Default" ? mode === "light" ? "Default Light" : "Default Dark" : rawPreset === "Onyx" || rawPreset === "onyx" ? mode === "light" ? "Onyx Light" : "Onyx Dark" : rawPreset, builtIn = lookupBuiltInSeeds(mode, presetName), pluginSeeds = !builtIn && presetName ? findPluginThemeSeeds(userSettings.themes, mode, presetName) : null, customSeedsObj = mode === "light" ? userSettings.customThemeSeedsLight : userSettings.customThemeSeedsDark, mergedSeeds = builtIn ? { ...builtIn } : pluginSeeds ? { ...pluginSeeds } : null;
  if (customSeedsObj && typeof customSeedsObj == "object") {
    let cBg = isSafeCssColor(customSeedsObj.background) ? customSeedsObj.background.trim() : null, cFg = isSafeCssColor(customSeedsObj.foregroundOverride) ? customSeedsObj.foregroundOverride.trim() : isSafeCssColor(customSeedsObj.foreground) ? customSeedsObj.foreground.trim() : null, cPri = isSafeCssColor(customSeedsObj.primary) ? customSeedsObj.primary.trim() : null;
    if (cBg || cFg || cPri) {
      let fallbackSeeds = mergedSeeds ?? BUILT_IN_THEMES[mode][mode === "light" ? "Onyx Light" : "Onyx Dark"];
      mergedSeeds = {
        background: cBg ?? fallbackSeeds.background,
        foreground: cFg ?? fallbackSeeds.foreground,
        primary: cPri ?? fallbackSeeds.primary
      };
    }
  }
  return mergedSeeds ? {
    presetName: presetName || null,
    cssVariables: buildCssVariablesFromSeeds(mode, mergedSeeds, highContrast)
  } : { presetName: presetName || null, cssVariables: {} };
}
function resolveHostTheme(options = {}) {
  let homeDir = options.homeDir ?? os5.homedir(), configPath = options.configJsonPath ?? path10.join(homeDir, ".gemini", "config", "config.json"), storagePath = options.appStoragePath ?? defaultAppStoragePath(options.platform, homeDir, options.env), cfg = readJsonFileSafe(configPath), storage = readJsonFileSafe(storagePath), userSettings = cfg?.userSettings && typeof cfg.userSettings == "object" && !Array.isArray(cfg.userSettings) ? cfg.userSettings : cfg ?? {}, rawMode = userSettings.themeMode, mode = "system";
  rawMode === 1 || rawMode === "1" || rawMode === "THEME_MODE_LIGHT" || rawMode === "light" || rawMode === "hcLight" ? mode = "light" : (rawMode === 2 || rawMode === "2" || rawMode === "THEME_MODE_DARK" || rawMode === "dark" || rawMode === "hcDark") && (mode = "dark");
  let rawContrast = userSettings.contrast ?? storage?.["jetski.contrast"], highContrast = rawContrast === 2 || rawContrast === "2" || rawContrast === "CONTRAST_HIGH" || rawMode === "hcDark" || rawMode === "hcLight", darkPalette = resolvePaletteForMode("dark", userSettings, storage, highContrast), lightPalette = resolvePaletteForMode("light", userSettings, storage, highContrast);
  return mode === "dark" ? {
    mode,
    presetName: darkPalette.presetName,
    cssVariables: darkPalette.cssVariables,
    darkVariables: darkPalette.cssVariables,
    lightVariables: lightPalette.cssVariables
  } : mode === "light" ? {
    mode,
    presetName: lightPalette.presetName,
    cssVariables: lightPalette.cssVariables,
    darkVariables: darkPalette.cssVariables,
    lightVariables: lightPalette.cssVariables
  } : {
    mode: "system",
    presetName: darkPalette.presetName ?? lightPalette.presetName,
    cssVariables: {},
    darkVariables: darkPalette.cssVariables,
    lightVariables: lightPalette.cssVariables
  };
}

// src/server/sidecar.ts
var MAX_JSON_BODY_BYTES = 1024 * 1024, LS_WATCH_INTERVAL_MS = 5e3, LS_WATCH_MAX_FAILURES = 3, SidecarResponse = class {
  body;
  contentType;
  status;
  headers;
  constructor(body, init = {}) {
    this.body = body, this.contentType = init.contentType ?? "text/plain; charset=utf-8", this.status = init.status ?? 200, this.headers = init.headers;
  }
}, FALLBACK_PRELOAD_JS = `(function () {
  var params = new URLSearchParams(window.location.search);
  var token = params.get("token") || "";
  var conversationId = params.get("conversationId") || "";
  var postToHost = function (msg) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, "*");
    }
  };
  var sidecarFetch = function (url, options) {
    var opts = options || {};
    var headers = new Headers(opts.headers || {});
    if (!headers.has("Content-Type") && opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("X-Sidecar-Token", token);
    }
    return fetch(url, Object.assign({}, opts, { headers: headers }));
  };
  window.sidecar = {
    conversationId: conversationId || null,
    fetch: sidecarFetch,
    getWorkspaceUris: function () {
      return Promise.resolve([]);
    },
    onWorkspaceChange: function () {
      return function () {};
    },
    agent: {
      sendMessage: function (message, convId) {
        return sidecarFetch("/_sidecar/send-message", {
          method: "POST",
          body: JSON.stringify({
            conversationId: convId || conversationId,
            message: message
          })
        }).then(function (r) {
          if (!r.ok) throw new Error("Failed to send message (HTTP " + r.status + ")");
          return r.json();
        });
      }
    },
    ui: {
      toggleAuxPane: function (request) {
        postToHost({ type: "toggle-aux-pane", payload: request });
      },
      toggleConversation: function (convId, options) {
        var payload =
          options && typeof options === "object"
            ? Object.assign({ conversationId: convId }, options)
            : { conversationId: convId };
        postToHost({ type: "toggle-conversation", payload: payload });
      }
    }
  };
})();
`;
function isAllowedLoopbackOrigin(origin) {
  if (!origin || origin === "null" || /^plugin:\/\/[a-z0-9._-]+$/i.test(origin)) return !0;
  try {
    let parsed = new URL(origin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
      return !1;
    let host = parsed.hostname.toLowerCase();
    return host === "127.0.0.1" || host === "localhost" || host === "::1" || host === "[::1]";
  } catch {
    return !1;
  }
}
function verifySidecarToken(provided, expected2) {
  if (!expected2) return !0;
  if (!provided) return !1;
  let a = Buffer.from(provided, "utf8"), b = Buffer.from(expected2, "utf8");
  return a.length !== b.length ? !1 : crypto2.timingSafeEqual(a, b);
}
function resolveInitialHostTheme(configJsonPath = path11.join(os6.homedir(), ".gemini", "config", "config.json"), appStoragePath) {
  return resolveHostTheme({ configJsonPath, appStoragePath }).mode;
}
function serializeCssVars(vars) {
  return Object.entries(vars ?? {}).filter(
    ([k, v]) => /^--[a-z0-9-]+$/i.test(k) && typeof v == "string" && v.trim().length > 0 && !/[;<>{}]/.test(v)
  ).map(([k, v]) => `${k}:${v.trim()};`).join("");
}
function injectSidecarBootstrap(html, options = {}) {
  let tokenParam = options.uiToken ? `?token=${encodeURIComponent(options.uiToken)}` : "", themeMode = options.initialTheme ?? "system", themeBootstrap = themeMode === "dark" || themeMode === "light" ? `document.documentElement.setAttribute("data-theme",${JSON.stringify(themeMode)});` : 'document.documentElement.setAttribute("data-theme",window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");', cssRules = [], rootCss = serializeCssVars(options.themeVariables), darkCss = serializeCssVars(options.darkVariables), lightCss = serializeCssVars(options.lightVariables);
  rootCss && cssRules.push(`:root{${rootCss}}`), darkCss && cssRules.push(`:root[data-theme="dark"]{${darkCss}}`), lightCss && cssRules.push(`:root[data-theme="light"]{${lightCss}}`);
  let themeStyleTag = cssRules.length > 0 ? `    <style id="fr-host-theme">${cssRules.join("")}</style>` : "", snippet = [
    '    <meta name="flight-recorder-transport" content="sidecar" />',
    ...themeStyleTag ? [themeStyleTag] : [],
    `    <script>${themeBootstrap}</script>`,
    `    <script src="/preload.js${tokenParam}"></script>`
  ].join(`
`);
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${snippet}
  </head>`) : `${snippet}
${html}`;
}
function isSafeParamKey(key) {
  return key !== "__proto__" && key !== "constructor" && key !== "prototype";
}
function readBoundedJsonBody(req, res, limitBytes) {
  return new Promise((resolvePromise) => {
    let chunks = [], byteLength = 0, settled = !1;
    req.on("data", (chunk) => {
      if (settled) {
        byteLength + chunk.length > limitBytes + 65536 && req.destroy();
        return;
      }
      if (byteLength += chunk.length, byteLength > limitBytes) {
        settled = !0, chunks.length = 0, res.headersSent || (res.writeHead(413, {
          "Content-Type": "application/json; charset=utf-8",
          Connection: "close"
        }), res.end(JSON.stringify({ error: "Payload Too Large" }), () => req.destroy())), resolvePromise({ aborted: !0 });
        return;
      }
      chunks.push(chunk);
    }), req.on("end", () => {
      if (settled) return;
      settled = !0;
      let raw = Buffer.concat(chunks).toString("utf8").trim();
      if (!raw) {
        resolvePromise({ ok: !0, body: null });
        return;
      }
      try {
        let parsed = JSON.parse(raw);
        if (typeof parsed != "object" || parsed === null || Array.isArray(parsed)) {
          resolvePromise({
            ok: !1,
            status: 400,
            error: "JSON body must be an object"
          });
          return;
        }
        resolvePromise({ ok: !0, body: parsed });
      } catch {
        resolvePromise({ ok: !1, status: 400, error: "Invalid JSON" });
      }
    }), req.on("error", (err) => {
      settled || (settled = !0, resolvePromise({
        ok: !1,
        status: 400,
        error: err?.message || "Request stream error"
      }));
    });
  });
}
function isResponseLike(val) {
  return typeof val == "object" && val !== null && "body" in val && "contentType" in val && typeof val.contentType == "string";
}
var StandaloneLoopbackSidecar = class {
  pages = /* @__PURE__ */ new Map();
  apis = /* @__PURE__ */ new Map();
  apiBodyLimits = /* @__PURE__ */ new Map();
  server = null;
  port;
  host;
  uiToken;
  bodyLimitBytes;
  constructor(options = {}) {
    let rawPort = options.port !== void 0 ? Number(options.port) : Number(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || 0);
    this.port = Number.isInteger(rawPort) && rawPort >= 0 ? rawPort : 0, this.host = options.host || "127.0.0.1", this.uiToken = options.uiToken !== void 0 ? options.uiToken : process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN || "", this.bodyLimitBytes = options.bodyLimitBytes ?? MAX_JSON_BODY_BYTES;
  }
  page(routePath, handler) {
    return this.pages.set(routePath, handler), this;
  }
  api(routePath, handler, method = "POST") {
    let methodMap = this.apis.get(routePath);
    return methodMap || (methodMap = /* @__PURE__ */ new Map(), this.apis.set(routePath, methodMap)), methodMap.set(method.toUpperCase(), handler), this;
  }
  setApiBodyLimit(routePath, maxBytes) {
    return this.apiBodyLimits.set(routePath, maxBytes), this;
  }
  getHttpServer() {
    return this.server;
  }
  run() {
    if (this.server) return Promise.resolve(this.server);
    this.pages.has("/preload.js") || this.pages.set(
      "/preload.js",
      () => new SidecarResponse(FALLBACK_PRELOAD_JS, {
        contentType: "text/javascript; charset=utf-8",
        headers: { "Cache-Control": "no-store" }
      })
    );
    let server = http.createServer(async (req, res) => {
      let method = String(req.method || "GET").toUpperCase(), parsedUrl;
      try {
        parsedUrl = new URL(req.url || "/", "http://127.0.0.1");
      } catch {
        parsedUrl = new URL("/", "http://127.0.0.1");
      }
      let pathname = parsedUrl.pathname, originHeader = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
      if (!isAllowedLoopbackOrigin(originHeader)) {
        res.writeHead(403, { "Content-Type": "application/json; charset=utf-8" }), res.end(
          method === "HEAD" ? void 0 : JSON.stringify({ error: "Forbidden origin" })
        );
        return;
      }
      if (originHeader && originHeader !== "null" && (res.setHeader("Access-Control-Allow-Origin", originHeader), res.setHeader("Vary", "Origin")), method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Sidecar-Token"
        }), res.end();
        return;
      }
      if ((method === "GET" || method === "HEAD") && pathname === "/_sidecar/health") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }), res.end(
          method === "HEAD" ? void 0 : JSON.stringify({ ok: !0, status: "ok", pid: process.pid })
        );
        return;
      }
      let rawHeaderTok = req.headers["x-sidecar-token"], headerTok = Array.isArray(rawHeaderTok) ? rawHeaderTok[0] : rawHeaderTok, urlTok = parsedUrl.searchParams.get("token") || "", providedTok = String(headerTok || urlTok || ""), cleanQueryEntries = [];
      for (let [k, v] of parsedUrl.searchParams.entries())
        !isSafeParamKey(k) || k.toLowerCase() === "token" || cleanQueryEntries.push([k, v]);
      if ((method === "GET" || method === "HEAD") && this.pages.has(pathname)) {
        if (this.uiToken && !verifySidecarToken(providedTok, this.uiToken)) {
          res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" }), res.end(method === "HEAD" ? void 0 : "Unauthorized");
          return;
        }
        try {
          let out = await this.pages.get(pathname)(Object.fromEntries(cleanQueryEntries));
          if (res.headersSent || res.writableEnded) return;
          if (isResponseLike(out)) {
            res.writeHead(out.status ?? 200, {
              "Content-Type": out.contentType,
              ...out.headers
            }), res.end(method === "HEAD" ? void 0 : out.body);
            return;
          }
          res.writeHead(200, {
            "Content-Type": pathname.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8"
          }), res.end(method === "HEAD" ? void 0 : String(out ?? ""));
        } catch (err) {
          process.stderr.write(
            `[flight-recorder-sidecar] page error on ${pathname}: ${err instanceof Error ? err.message : String(err)}
`
          ), res.headersSent || (res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }), res.end(method === "HEAD" ? void 0 : "Internal Server Error"));
        }
        return;
      }
      if (this.apis.has(pathname)) {
        if (this.uiToken && !verifySidecarToken(providedTok, this.uiToken)) {
          res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" }), res.end(
            method === "HEAD" ? void 0 : JSON.stringify({ error: "Unauthorized" })
          );
          return;
        }
        let methodMap = this.apis.get(pathname), handler = methodMap.get(method) || (method === "HEAD" ? methodMap.get("GET") : void 0);
        if (!handler) {
          res.writeHead(405, {
            "Content-Type": "application/json; charset=utf-8",
            Allow: Array.from(methodMap.keys()).join(", ")
          }), res.end(
            method === "HEAD" ? void 0 : JSON.stringify({ error: "Method Not Allowed" })
          );
          return;
        }
        let bodyObj = null;
        if (method !== "GET" && method !== "HEAD") {
          let limitBytes = this.apiBodyLimits.get(pathname) ?? this.bodyLimitBytes, parsedBody = await readBoundedJsonBody(req, res, limitBytes);
          if ("aborted" in parsedBody) return;
          if (!parsedBody.ok) {
            res.writeHead(parsedBody.status, {
              "Content-Type": "application/json; charset=utf-8"
            }), res.end(JSON.stringify({ error: parsedBody.error }));
            return;
          }
          bodyObj = parsedBody.body;
        }
        let bodyEntries = bodyObj ? Object.entries(bodyObj).filter(([k]) => isSafeParamKey(k)) : [], data = Object.fromEntries([...cleanQueryEntries, ...bodyEntries]);
        try {
          let out = await handler(data);
          if (res.headersSent || res.writableEnded) return;
          if (isResponseLike(out)) {
            res.writeHead(out.status ?? 200, {
              "Content-Type": out.contentType,
              ...out.headers
            }), res.end(method === "HEAD" ? void 0 : out.body);
            return;
          }
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }), res.end(method === "HEAD" ? void 0 : JSON.stringify(out ?? null));
        } catch (err) {
          process.stderr.write(
            `[flight-recorder-sidecar] api error on ${pathname}: ${err instanceof Error ? err.message : String(err)}
`
          ), res.headersSent || (res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" }), res.end(
            method === "HEAD" ? void 0 : JSON.stringify({ error: "Internal Server Error" })
          ));
        }
        return;
      }
      if (this.pages.has(pathname)) {
        res.writeHead(405, {
          "Content-Type": "application/json; charset=utf-8",
          Allow: "GET, HEAD"
        }), res.end(JSON.stringify({ error: "Method Not Allowed" }));
        return;
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }), res.end(method === "HEAD" ? void 0 : "Not Found");
    });
    return new Promise((resolvePromise, rejectPromise) => {
      server.once("error", rejectPromise), server.listen(this.port, this.host, () => {
        server.removeListener("error", rejectPromise), this.server = server;
        let addr = server.address();
        addr && typeof addr == "object" && (this.port = addr.port), resolvePromise(server);
      });
    });
  }
  close() {
    if (!this.server) return Promise.resolve();
    let srv = this.server;
    return this.server = null, new Promise((resolvePromise) => {
      srv.close(() => resolvePromise()), srv.closeAllConnections?.();
    });
  }
};
async function tryLoadSidecarSdk() {
  try {
    let sdk = await import("sidecar_sdk");
    if (typeof sdk?.SidecarApp == "function" && typeof sdk?.Response == "function")
      return {
        SidecarApp: sdk.SidecarApp,
        Response: sdk.Response
      };
  } catch {
  }
  return null;
}
function createApiHandler(schema, fn, ResponseClass) {
  return async (rawData = {}) => {
    try {
      let parsed = schema ? schema.parse(rawData ?? {}) : {}, payload = await fn(parsed);
      return new ResponseClass(JSON.stringify(payload ?? null), {
        contentType: "application/json; charset=utf-8",
        status: 200,
        headers: { "Cache-Control": "no-store" }
      });
    } catch (err) {
      if (err instanceof ZodError) {
        let msg = err.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ");
        return new ResponseClass(JSON.stringify({ error: `Invalid request: ${msg}` }), {
          contentType: "application/json; charset=utf-8",
          status: 400
        });
      }
      return err instanceof AppServiceError ? new ResponseClass(JSON.stringify({ error: err.message }), {
        contentType: "application/json; charset=utf-8",
        status: err.statusCode
      }) : (process.stderr.write(
        `[flight-recorder-sidecar] handler failure: ${err instanceof Error ? err.message : String(err)}
`
      ), new ResponseClass(JSON.stringify({ error: "Internal Server Error" }), {
        contentType: "application/json; charset=utf-8",
        status: 500
      }));
    }
  };
}
async function createTrackerSidecarServer(options) {
  let sdk = options.forceStandalone ? null : await tryLoadSidecarSdk(), mode = sdk ? "sidecar_sdk" : "standalone", ResponseClass = sdk ? sdk.Response : SidecarResponse, app = sdk ? new sdk.SidecarApp() : new StandaloneLoopbackSidecar({
    port: options.port,
    host: options.host,
    uiToken: options.uiToken
  }), appService = createTrackerAppService(options), version = readInstalledVersion(options.pluginRoot), serveDashboardHtml = () => {
    let rawHtml = readUiHtml(options.uiHtmlPath), uiToken = options.uiToken !== void 0 ? options.uiToken : process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN || "", resolvedTheme = resolveHostTheme({
      configJsonPath: options.configJsonPath,
      appStoragePath: options.appStoragePath
    }), html = injectSidecarBootstrap(rawHtml, {
      uiToken,
      initialTheme: resolvedTheme.mode,
      themeVariables: resolvedTheme.cssVariables,
      darkVariables: resolvedTheme.darkVariables,
      lightVariables: resolvedTheme.lightVariables
    });
    return new ResponseClass(html, {
      contentType: "text/html; charset=utf-8",
      status: 200,
      headers: { "Cache-Control": "no-store" }
    });
  };
  return app.page("/", serveDashboardHtml), app.page("/index.html", serveDashboardHtml), app.api(
    "/api/health",
    () => new ResponseClass(
      JSON.stringify({
        ok: !0,
        status: "ok",
        version,
        mode,
        pid: process.pid,
        dataDir: options.dataDir
      }),
      {
        contentType: "application/json; charset=utf-8",
        status: 200,
        headers: { "Cache-Control": "no-store" }
      }
    ),
    "GET"
  ), app.api(
    "/api/dashboard",
    createApiHandler(
      DashboardQuerySchema,
      (input) => appService.getDashboardData(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/project",
    createApiHandler(
      ProjectDetailQuerySchema,
      (input) => appService.getProjectDetail(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/chat",
    createApiHandler(
      ChatDetailQuerySchema,
      (input) => appService.getChatDetail(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/rescan",
    createApiHandler(
      RescanQuerySchema,
      (input) => appService.rescanAll(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/pricing",
    createApiHandler(
      UpdatePricingSchema,
      (input) => appService.updatePricing(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/assign-project",
    createApiHandler(
      AssignProjectSchema,
      (input) => appService.assignProject(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/check-update",
    createApiHandler(
      CheckUpdateSchema,
      (input) => appService.checkUpdate(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/dismiss-update",
    createApiHandler(
      DismissUpdateSchema,
      (input) => appService.dismissUpdate(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/update-preferences",
    createApiHandler(
      UpdatePreferencesSchema,
      (input) => appService.setUpdatePreferences(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/start-conversation",
    createApiHandler(
      StartConversationSchema,
      (input) => appService.startConversation(input),
      ResponseClass
    ),
    "POST"
  ), app instanceof StandaloneLoopbackSidecar && app.setApiBodyLimit("/api/import-remote-snapshot", 48 * 1024 * 1024), app.api(
    "/api/import-remote-snapshot",
    createApiHandler(
      ImportRemoteSnapshotSchema,
      (input) => appService.importRemoteSnapshot(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/remove-remote-host",
    createApiHandler(
      RemoveRemoteHostSchema,
      (input) => appService.removeRemoteHost(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/save-remote-host-config",
    createApiHandler(
      SaveRemoteHostConfigSchema,
      (input) => appService.saveRemoteHostConfig(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/delete-remote-host-config",
    createApiHandler(
      DeleteRemoteHostConfigSchema,
      (input) => appService.deleteRemoteHostConfig(input),
      ResponseClass
    ),
    "POST"
  ), app.api(
    "/api/open-remotes-dir",
    createApiHandler(null, () => appService.openRemotesDir(), ResponseClass),
    "POST"
  ), {
    app,
    mode,
    async start() {
      let serverOrVoid = await app.run(), boundPort = null;
      if (app instanceof StandaloneLoopbackSidecar)
        boundPort = app.port;
      else if (serverOrVoid && typeof serverOrVoid.address == "function") {
        let addr = serverOrVoid.address();
        addr && typeof addr == "object" && (boundPort = addr.port);
      } else if (process.env.ANTIGRAVITY_SIDECAR_WEB_PORT) {
        let envPort = Number(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT);
        Number.isInteger(envPort) && envPort > 0 && (boundPort = envPort);
      }
      let close = async () => {
        typeof app.close == "function" ? await app.close() : serverOrVoid && typeof serverOrVoid.close == "function" && await new Promise((resolvePromise) => {
          serverOrVoid.close(() => resolvePromise());
        });
      };
      return {
        app,
        mode,
        port: boundPort,
        url: boundPort ? `http://127.0.0.1:${boundPort}` : null,
        close
      };
    }
  };
}
function parseHostPort(address) {
  let trimmed = address.trim();
  if (!trimmed) return null;
  let bracketMatch = /^\[([^\]]+)\]:(\d+)$/.exec(trimmed);
  if (bracketMatch) {
    let port2 = Number(bracketMatch[2]);
    return Number.isInteger(port2) && port2 > 0 && port2 <= 65535 ? { host: bracketMatch[1], port: port2 } : null;
  }
  let idx = trimmed.lastIndexOf(":");
  if (idx <= 0) return null;
  let host = trimmed.slice(0, idx), port = Number(trimmed.slice(idx + 1));
  return !host || !Number.isInteger(port) || port <= 0 || port > 65535 ? null : { host, port };
}
function watchLanguageServerLifecycle(onLost, options = {}) {
  let addr = options.lsAddress ?? process.env.ANTIGRAVITY_LS_ADDRESS ?? "", target = parseHostPort(addr);
  if (!target)
    return { active: !1, stop: () => {
    } };
  let intervalMs = options.intervalMs ?? LS_WATCH_INTERVAL_MS, maxFailures = options.maxFailures ?? LS_WATCH_MAX_FAILURES, consecutiveFailures = 0, stopped = !1, timer = setInterval(() => {
    if (stopped) return;
    let sock = net.createConnection({ host: target.host, port: target.port }), handled = !1, finish = (ok) => {
      handled || (handled = !0, sock.destroy(), !stopped && (ok ? consecutiveFailures = 0 : (consecutiveFailures += 1, consecutiveFailures >= maxFailures && (stop(), onLost()))));
    };
    sock.setTimeout(1500), sock.once("connect", () => finish(!0)), sock.once("timeout", () => finish(!1)), sock.once("error", () => finish(!1));
  }, intervalMs);
  timer.unref();
  let stop = () => {
    stopped || (stopped = !0, clearInterval(timer));
  };
  return { active: !0, stop };
}
async function startSidecarMain(argv = process.argv.slice(2)) {
  let uiHtmlPath = path11.resolve(import.meta.dirname, "..", "ui", "index.html"), pluginRoot = path11.resolve(import.meta.dirname, "..", ".."), dataDir = resolveAndPrepareDataDir({
    argv,
    pluginRoot,
    logPrefix: "[flight-recorder-sidecar]"
  }), db = new TrackerDatabase(dataDir), handle = await (await createTrackerSidecarServer({
    db,
    dataDir,
    uiHtmlPath,
    pluginRoot
  })).start();
  createTrackerAppService({ db, dataDir, uiHtmlPath, pluginRoot }).scanNow().catch((err) => {
    process.stderr.write(
      `[flight-recorder-sidecar] initial scan warning: ${err instanceof Error ? err.message : String(err)}
`
    );
  });
  let shuttingDown = !1, lsWatcher = {
    active: !1,
    stop: () => {
    }
  }, shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = !0, lsWatcher.stop(), setTimeout(() => process.exit(0), 1500).unref(), Promise.resolve(handle.close()).catch(() => {
    }).finally(() => {
      try {
        db.close();
      } catch {
      }
      process.exit(0);
    });
  };
  return lsWatcher = watchLanguageServerLifecycle(shutdown), process.on("SIGINT", shutdown), process.on("SIGTERM", shutdown), handle;
}
var isDirectEntry = !!process.argv[1] && pathToFileURL(path11.resolve(process.argv[1])).href === import.meta.url;
isDirectEntry && process.env.NODE_ENV !== "test" && startSidecarMain().catch((err) => {
  process.stderr.write(
    `[flight-recorder-sidecar] fatal error: ${err instanceof Error ? err.stack ?? err.message : String(err)}
`
  ), process.exit(1);
});
export {
  SidecarResponse,
  StandaloneLoopbackSidecar,
  createTrackerSidecarServer,
  indexRemoteMirrorToSnapshot,
  injectSidecarBootstrap,
  isAllowedLoopbackOrigin,
  resolveInitialHostTheme,
  startSidecarMain,
  verifySidecarToken,
  watchLanguageServerLifecycle
};
