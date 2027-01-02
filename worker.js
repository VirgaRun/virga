var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/entity.js
var entityKind = /* @__PURE__ */ Symbol.for("drizzle:entityKind");
function is(value, type) {
  if (!value || typeof value !== "object") {
    return false;
  }
  if (value instanceof type) {
    return true;
  }
  if (!Object.prototype.hasOwnProperty.call(type, entityKind)) {
    throw new Error(
      `Class "${type.name ?? "<unknown>"}" doesn't look like a Drizzle entity. If this is incorrect and the class is provided by Drizzle, please report this as a bug.`
    );
  }
  let cls = Object.getPrototypeOf(value).constructor;
  if (cls) {
    while (cls) {
      if (entityKind in cls && cls[entityKind] === type[entityKind]) {
        return true;
      }
      cls = Object.getPrototypeOf(cls);
    }
  }
  return false;
}
__name(is, "is");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/logger.js
var ConsoleLogWriter = class {
  static {
    __name(this, "ConsoleLogWriter");
  }
  static [entityKind] = "ConsoleLogWriter";
  write(message) {
    console.log(message);
  }
};
var DefaultLogger = class {
  static {
    __name(this, "DefaultLogger");
  }
  static [entityKind] = "DefaultLogger";
  writer;
  constructor(config) {
    this.writer = config?.writer ?? new ConsoleLogWriter();
  }
  logQuery(query, params) {
    const stringifiedParams = params.map((p) => {
      try {
        return JSON.stringify(p);
      } catch {
        return String(p);
      }
    });
    const paramsStr = stringifiedParams.length ? ` -- params: [${stringifiedParams.join(", ")}]` : "";
    this.writer.write(`Query: ${query}${paramsStr}`);
  }
};
var NoopLogger = class {
  static {
    __name(this, "NoopLogger");
  }
  static [entityKind] = "NoopLogger";
  logQuery() {
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/table.utils.js
var TableName = /* @__PURE__ */ Symbol.for("drizzle:Name");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/table.js
var Schema = /* @__PURE__ */ Symbol.for("drizzle:Schema");
var Columns = /* @__PURE__ */ Symbol.for("drizzle:Columns");
var ExtraConfigColumns = /* @__PURE__ */ Symbol.for("drizzle:ExtraConfigColumns");
var OriginalName = /* @__PURE__ */ Symbol.for("drizzle:OriginalName");
var BaseName = /* @__PURE__ */ Symbol.for("drizzle:BaseName");
var IsAlias = /* @__PURE__ */ Symbol.for("drizzle:IsAlias");
var ExtraConfigBuilder = /* @__PURE__ */ Symbol.for("drizzle:ExtraConfigBuilder");
var IsDrizzleTable = /* @__PURE__ */ Symbol.for("drizzle:IsDrizzleTable");
var Table = class {
  static {
    __name(this, "Table");
  }
  static [entityKind] = "Table";
  /** @internal */
  static Symbol = {
    Name: TableName,
    Schema,
    OriginalName,
    Columns,
    ExtraConfigColumns,
    BaseName,
    IsAlias,
    ExtraConfigBuilder
  };
  /**
   * @internal
   * Can be changed if the table is aliased.
   */
  [TableName];
  /**
   * @internal
   * Used to store the original name of the table, before any aliasing.
   */
  [OriginalName];
  /** @internal */
  [Schema];
  /** @internal */
  [Columns];
  /** @internal */
  [ExtraConfigColumns];
  /**
   *  @internal
   * Used to store the table name before the transformation via the `tableCreator` functions.
   */
  [BaseName];
  /** @internal */
  [IsAlias] = false;
  /** @internal */
  [IsDrizzleTable] = true;
  /** @internal */
  [ExtraConfigBuilder] = void 0;
  constructor(name, schema, baseName) {
    this[TableName] = this[OriginalName] = name;
    this[Schema] = schema;
    this[BaseName] = baseName;
  }
};
function getTableName(table) {
  return table[TableName];
}
__name(getTableName, "getTableName");
function getTableUniqueName(table) {
  return `${table[Schema] ?? "public"}.${table[TableName]}`;
}
__name(getTableUniqueName, "getTableUniqueName");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/column.js
var Column = class {
  static {
    __name(this, "Column");
  }
  constructor(table, config) {
    this.table = table;
    this.config = config;
    this.name = config.name;
    this.keyAsName = config.keyAsName;
    this.notNull = config.notNull;
    this.default = config.default;
    this.defaultFn = config.defaultFn;
    this.onUpdateFn = config.onUpdateFn;
    this.hasDefault = config.hasDefault;
    this.primary = config.primaryKey;
    this.isUnique = config.isUnique;
    this.uniqueName = config.uniqueName;
    this.uniqueType = config.uniqueType;
    this.dataType = config.dataType;
    this.columnType = config.columnType;
    this.generated = config.generated;
    this.generatedIdentity = config.generatedIdentity;
  }
  static [entityKind] = "Column";
  name;
  keyAsName;
  primary;
  notNull;
  default;
  defaultFn;
  onUpdateFn;
  hasDefault;
  isUnique;
  uniqueName;
  uniqueType;
  dataType;
  columnType;
  enumValues = void 0;
  generated = void 0;
  generatedIdentity = void 0;
  config;
  mapFromDriverValue(value) {
    return value;
  }
  mapToDriverValue(value) {
    return value;
  }
  // ** @internal */
  shouldDisableInsert() {
    return this.config.generated !== void 0 && this.config.generated.type !== "byDefault";
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/column-builder.js
var ColumnBuilder = class {
  static {
    __name(this, "ColumnBuilder");
  }
  static [entityKind] = "ColumnBuilder";
  config;
  constructor(name, dataType, columnType) {
    this.config = {
      name,
      keyAsName: name === "",
      notNull: false,
      default: void 0,
      hasDefault: false,
      primaryKey: false,
      isUnique: false,
      uniqueName: void 0,
      uniqueType: void 0,
      dataType,
      columnType,
      generated: void 0
    };
  }
  /**
   * Changes the data type of the column. Commonly used with `json` columns. Also, useful for branded types.
   *
   * @example
   * ```ts
   * const users = pgTable('users', {
   * 	id: integer('id').$type<UserId>().primaryKey(),
   * 	details: json('details').$type<UserDetails>().notNull(),
   * });
   * ```
   */
  $type() {
    return this;
  }
  /**
   * Adds a `not null` clause to the column definition.
   *
   * Affects the `select` model of the table - columns *without* `not null` will be nullable on select.
   */
  notNull() {
    this.config.notNull = true;
    return this;
  }
  /**
   * Adds a `default <value>` clause to the column definition.
   *
   * Affects the `insert` model of the table - columns *with* `default` are optional on insert.
   *
   * If you need to set a dynamic default value, use {@link $defaultFn} instead.
   */
  default(value) {
    this.config.default = value;
    this.config.hasDefault = true;
    return this;
  }
  /**
   * Adds a dynamic default value to the column.
   * The function will be called when the row is inserted, and the returned value will be used as the column value.
   *
   * **Note:** This value does not affect the `drizzle-kit` behavior, it is only used at runtime in `drizzle-orm`.
   */
  $defaultFn(fn) {
    this.config.defaultFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  /**
   * Alias for {@link $defaultFn}.
   */
  $default = this.$defaultFn;
  /**
   * Adds a dynamic update value to the column.
   * The function will be called when the row is updated, and the returned value will be used as the column value if none is provided.
   * If no `default` (or `$defaultFn`) value is provided, the function will be called when the row is inserted as well, and the returned value will be used as the column value.
   *
   * **Note:** This value does not affect the `drizzle-kit` behavior, it is only used at runtime in `drizzle-orm`.
   */
  $onUpdateFn(fn) {
    this.config.onUpdateFn = fn;
    this.config.hasDefault = true;
    return this;
  }
  /**
   * Alias for {@link $onUpdateFn}.
   */
  $onUpdate = this.$onUpdateFn;
  /**
   * Adds a `primary key` clause to the column definition. This implicitly makes the column `not null`.
   *
   * In SQLite, `integer primary key` implicitly makes the column auto-incrementing.
   */
  primaryKey() {
    this.config.primaryKey = true;
    this.config.notNull = true;
    return this;
  }
  /** @internal Sets the name of the column to the key within the table definition if a name was not given. */
  setName(name) {
    if (this.config.name !== "") return;
    this.config.name = name;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/pg-core/foreign-keys.js
var ForeignKeyBuilder = class {
  static {
    __name(this, "ForeignKeyBuilder");
  }
  static [entityKind] = "PgForeignKeyBuilder";
  /** @internal */
  reference;
  /** @internal */
  _onUpdate = "no action";
  /** @internal */
  _onDelete = "no action";
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action === void 0 ? "no action" : action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action === void 0 ? "no action" : action;
    return this;
  }
  /** @internal */
  build(table) {
    return new ForeignKey(table, this);
  }
};
var ForeignKey = class {
  static {
    __name(this, "ForeignKey");
  }
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "PgForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/tracing-utils.js
function iife(fn, ...args) {
  return fn(...args);
}
__name(iife, "iife");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/pg-core/unique-constraint.js
function uniqueKeyName(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}
__name(uniqueKeyName, "uniqueKeyName");
var UniqueConstraintBuilder = class {
  static {
    __name(this, "UniqueConstraintBuilder");
  }
  constructor(columns, name) {
    this.name = name;
    this.columns = columns;
  }
  static [entityKind] = "PgUniqueConstraintBuilder";
  /** @internal */
  columns;
  /** @internal */
  nullsNotDistinctConfig = false;
  nullsNotDistinct() {
    this.nullsNotDistinctConfig = true;
    return this;
  }
  /** @internal */
  build(table) {
    return new UniqueConstraint(table, this.columns, this.nullsNotDistinctConfig, this.name);
  }
};
var UniqueOnConstraintBuilder = class {
  static {
    __name(this, "UniqueOnConstraintBuilder");
  }
  static [entityKind] = "PgUniqueOnConstraintBuilder";
  /** @internal */
  name;
  constructor(name) {
    this.name = name;
  }
  on(...columns) {
    return new UniqueConstraintBuilder(columns, this.name);
  }
};
var UniqueConstraint = class {
  static {
    __name(this, "UniqueConstraint");
  }
  constructor(table, columns, nullsNotDistinct, name) {
    this.table = table;
    this.columns = columns;
    this.name = name ?? uniqueKeyName(this.table, this.columns.map((column) => column.name));
    this.nullsNotDistinct = nullsNotDistinct;
  }
  static [entityKind] = "PgUniqueConstraint";
  columns;
  name;
  nullsNotDistinct = false;
  getName() {
    return this.name;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/pg-core/utils/array.js
function parsePgArrayValue(arrayString, startFrom, inQuotes) {
  for (let i = startFrom; i < arrayString.length; i++) {
    const char = arrayString[i];
    if (char === "\\") {
      i++;
      continue;
    }
    if (char === '"') {
      return [arrayString.slice(startFrom, i).replace(/\\/g, ""), i + 1];
    }
    if (inQuotes) {
      continue;
    }
    if (char === "," || char === "}") {
      return [arrayString.slice(startFrom, i).replace(/\\/g, ""), i];
    }
  }
  return [arrayString.slice(startFrom).replace(/\\/g, ""), arrayString.length];
}
__name(parsePgArrayValue, "parsePgArrayValue");
function parsePgNestedArray(arrayString, startFrom = 0) {
  const result = [];
  let i = startFrom;
  let lastCharIsComma = false;
  while (i < arrayString.length) {
    const char = arrayString[i];
    if (char === ",") {
      if (lastCharIsComma || i === startFrom) {
        result.push("");
      }
      lastCharIsComma = true;
      i++;
      continue;
    }
    lastCharIsComma = false;
    if (char === "\\") {
      i += 2;
      continue;
    }
    if (char === '"') {
      const [value2, startFrom2] = parsePgArrayValue(arrayString, i + 1, true);
      result.push(value2);
      i = startFrom2;
      continue;
    }
    if (char === "}") {
      return [result, i + 1];
    }
    if (char === "{") {
      const [value2, startFrom2] = parsePgNestedArray(arrayString, i + 1);
      result.push(value2);
      i = startFrom2;
      continue;
    }
    const [value, newStartFrom] = parsePgArrayValue(arrayString, i, false);
    result.push(value);
    i = newStartFrom;
  }
  return [result, i];
}
__name(parsePgNestedArray, "parsePgNestedArray");
function parsePgArray(arrayString) {
  const [result] = parsePgNestedArray(arrayString, 1);
  return result;
}
__name(parsePgArray, "parsePgArray");
function makePgArray(array) {
  return `{${array.map((item) => {
    if (Array.isArray(item)) {
      return makePgArray(item);
    }
    if (typeof item === "string") {
      return `"${item.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
    }
    return `${item}`;
  }).join(",")}}`;
}
__name(makePgArray, "makePgArray");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/pg-core/columns/common.js
var PgColumnBuilder = class extends ColumnBuilder {
  static {
    __name(this, "PgColumnBuilder");
  }
  foreignKeyConfigs = [];
  static [entityKind] = "PgColumnBuilder";
  array(size) {
    return new PgArrayBuilder(this.config.name, this, size);
  }
  references(ref2, actions = {}) {
    this.foreignKeyConfigs.push({ ref: ref2, actions });
    return this;
  }
  unique(name, config) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    this.config.uniqueType = config?.nulls;
    return this;
  }
  generatedAlwaysAs(as) {
    this.config.generated = {
      as,
      type: "always",
      mode: "stored"
    };
    return this;
  }
  /** @internal */
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref: ref2, actions }) => {
      return iife(
        (ref22, actions2) => {
          const builder = new ForeignKeyBuilder(() => {
            const foreignColumn = ref22();
            return { columns: [column], foreignColumns: [foreignColumn] };
          });
          if (actions2.onUpdate) {
            builder.onUpdate(actions2.onUpdate);
          }
          if (actions2.onDelete) {
            builder.onDelete(actions2.onDelete);
          }
          return builder.build(table);
        },
        ref2,
        actions
      );
    });
  }
  /** @internal */
  buildExtraConfigColumn(table) {
    return new ExtraConfigColumn(table, this.config);
  }
};
var PgColumn = class extends Column {
  static {
    __name(this, "PgColumn");
  }
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "PgColumn";
};
var ExtraConfigColumn = class extends PgColumn {
  static {
    __name(this, "ExtraConfigColumn");
  }
  static [entityKind] = "ExtraConfigColumn";
  getSQLType() {
    return this.getSQLType();
  }
  indexConfig = {
    order: this.config.order ?? "asc",
    nulls: this.config.nulls ?? "last",
    opClass: this.config.opClass
  };
  defaultConfig = {
    order: "asc",
    nulls: "last",
    opClass: void 0
  };
  asc() {
    this.indexConfig.order = "asc";
    return this;
  }
  desc() {
    this.indexConfig.order = "desc";
    return this;
  }
  nullsFirst() {
    this.indexConfig.nulls = "first";
    return this;
  }
  nullsLast() {
    this.indexConfig.nulls = "last";
    return this;
  }
  /**
   * ### PostgreSQL documentation quote
   *
   * > An operator class with optional parameters can be specified for each column of an index.
   * The operator class identifies the operators to be used by the index for that column.
   * For example, a B-tree index on four-byte integers would use the int4_ops class;
   * this operator class includes comparison functions for four-byte integers.
   * In practice the default operator class for the column's data type is usually sufficient.
   * The main point of having operator classes is that for some data types, there could be more than one meaningful ordering.
   * For example, we might want to sort a complex-number data type either by absolute value or by real part.
   * We could do this by defining two operator classes for the data type and then selecting the proper class when creating an index.
   * More information about operator classes check:
   *
   * ### Useful links
   * https://www.postgresql.org/docs/current/sql-createindex.html
   *
   * https://www.postgresql.org/docs/current/indexes-opclass.html
   *
   * https://www.postgresql.org/docs/current/xindex.html
   *
   * ### Additional types
   * If you have the `pg_vector` extension installed in your database, you can use the
   * `vector_l2_ops`, `vector_ip_ops`, `vector_cosine_ops`, `vector_l1_ops`, `bit_hamming_ops`, `bit_jaccard_ops`, `halfvec_l2_ops`, `sparsevec_l2_ops` options, which are predefined types.
   *
   * **You can always specify any string you want in the operator class, in case Drizzle doesn't have it natively in its types**
   *
   * @param opClass
   * @returns
   */
  op(opClass) {
    this.indexConfig.opClass = opClass;
    return this;
  }
};
var IndexedColumn = class {
  static {
    __name(this, "IndexedColumn");
  }
  static [entityKind] = "IndexedColumn";
  constructor(name, keyAsName, type, indexConfig) {
    this.name = name;
    this.keyAsName = keyAsName;
    this.type = type;
    this.indexConfig = indexConfig;
  }
  name;
  keyAsName;
  type;
  indexConfig;
};
var PgArrayBuilder = class extends PgColumnBuilder {
  static {
    __name(this, "PgArrayBuilder");
  }
  static [entityKind] = "PgArrayBuilder";
  constructor(name, baseBuilder, size) {
    super(name, "array", "PgArray");
    this.config.baseBuilder = baseBuilder;
    this.config.size = size;
  }
  /** @internal */
  build(table) {
    const baseColumn = this.config.baseBuilder.build(table);
    return new PgArray(
      table,
      this.config,
      baseColumn
    );
  }
};
var PgArray = class _PgArray extends PgColumn {
  static {
    __name(this, "PgArray");
  }
  constructor(table, config, baseColumn, range) {
    super(table, config);
    this.baseColumn = baseColumn;
    this.range = range;
    this.size = config.size;
  }
  size;
  static [entityKind] = "PgArray";
  getSQLType() {
    return `${this.baseColumn.getSQLType()}[${typeof this.size === "number" ? this.size : ""}]`;
  }
  mapFromDriverValue(value) {
    if (typeof value === "string") {
      value = parsePgArray(value);
    }
    return value.map((v) => this.baseColumn.mapFromDriverValue(v));
  }
  mapToDriverValue(value, isNestedArray = false) {
    const a = value.map(
      (v) => v === null ? null : is(this.baseColumn, _PgArray) ? this.baseColumn.mapToDriverValue(v, true) : this.baseColumn.mapToDriverValue(v)
    );
    if (isNestedArray) return a;
    return makePgArray(a);
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/pg-core/columns/enum.js
var PgEnumObjectColumnBuilder = class extends PgColumnBuilder {
  static {
    __name(this, "PgEnumObjectColumnBuilder");
  }
  static [entityKind] = "PgEnumObjectColumnBuilder";
  constructor(name, enumInstance) {
    super(name, "string", "PgEnumObjectColumn");
    this.config.enum = enumInstance;
  }
  /** @internal */
  build(table) {
    return new PgEnumObjectColumn(
      table,
      this.config
    );
  }
};
var PgEnumObjectColumn = class extends PgColumn {
  static {
    __name(this, "PgEnumObjectColumn");
  }
  static [entityKind] = "PgEnumObjectColumn";
  enum;
  enumValues = this.config.enum.enumValues;
  constructor(table, config) {
    super(table, config);
    this.enum = config.enum;
  }
  getSQLType() {
    return this.enum.enumName;
  }
};
var isPgEnumSym = /* @__PURE__ */ Symbol.for("drizzle:isPgEnum");
function isPgEnum(obj) {
  return !!obj && typeof obj === "function" && isPgEnumSym in obj && obj[isPgEnumSym] === true;
}
__name(isPgEnum, "isPgEnum");
var PgEnumColumnBuilder = class extends PgColumnBuilder {
  static {
    __name(this, "PgEnumColumnBuilder");
  }
  static [entityKind] = "PgEnumColumnBuilder";
  constructor(name, enumInstance) {
    super(name, "string", "PgEnumColumn");
    this.config.enum = enumInstance;
  }
  /** @internal */
  build(table) {
    return new PgEnumColumn(
      table,
      this.config
    );
  }
};
var PgEnumColumn = class extends PgColumn {
  static {
    __name(this, "PgEnumColumn");
  }
  static [entityKind] = "PgEnumColumn";
  enum = this.config.enum;
  enumValues = this.config.enum.enumValues;
  constructor(table, config) {
    super(table, config);
    this.enum = config.enum;
  }
  getSQLType() {
    return this.enum.enumName;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/subquery.js
var Subquery = class {
  static {
    __name(this, "Subquery");
  }
  static [entityKind] = "Subquery";
  constructor(sql2, fields, alias, isWith = false, usedTables = []) {
    this._ = {
      brand: "Subquery",
      sql: sql2,
      selectedFields: fields,
      alias,
      isWith,
      usedTables
    };
  }
  // getSQL(): SQL<unknown> {
  // 	return new SQL([this]);
  // }
};
var WithSubquery = class extends Subquery {
  static {
    __name(this, "WithSubquery");
  }
  static [entityKind] = "WithSubquery";
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/version.js
var version = "0.45.4";

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/tracing.js
var otel;
var rawTracer;
var tracer = {
  startActiveSpan(name, fn) {
    if (!otel) {
      return fn();
    }
    if (!rawTracer) {
      rawTracer = otel.trace.getTracer("drizzle-orm", version);
    }
    return iife(
      (otel2, rawTracer2) => rawTracer2.startActiveSpan(
        name,
        (span) => {
          try {
            return fn(span);
          } catch (e) {
            span.setStatus({
              code: otel2.SpanStatusCode.ERROR,
              message: e instanceof Error ? e.message : "Unknown error"
              // eslint-disable-line no-instanceof/no-instanceof
            });
            throw e;
          } finally {
            span.end();
          }
        }
      ),
      otel,
      rawTracer
    );
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/view-common.js
var ViewBaseConfig = /* @__PURE__ */ Symbol.for("drizzle:ViewBaseConfig");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sql/sql.js
var FakePrimitiveParam = class {
  static {
    __name(this, "FakePrimitiveParam");
  }
  static [entityKind] = "FakePrimitiveParam";
};
function isSQLWrapper(value) {
  return value !== null && value !== void 0 && typeof value.getSQL === "function";
}
__name(isSQLWrapper, "isSQLWrapper");
function mergeQueries(queries) {
  const result = { sql: "", params: [] };
  for (const query of queries) {
    result.sql += query.sql;
    result.params.push(...query.params);
    if (query.typings?.length) {
      if (!result.typings) {
        result.typings = [];
      }
      result.typings.push(...query.typings);
    }
  }
  return result;
}
__name(mergeQueries, "mergeQueries");
var StringChunk = class {
  static {
    __name(this, "StringChunk");
  }
  static [entityKind] = "StringChunk";
  value;
  constructor(value) {
    this.value = Array.isArray(value) ? value : [value];
  }
  getSQL() {
    return new SQL([this]);
  }
};
var SQL = class _SQL {
  static {
    __name(this, "SQL");
  }
  constructor(queryChunks) {
    this.queryChunks = queryChunks;
    for (const chunk3 of queryChunks) {
      if (is(chunk3, Table)) {
        const schemaName = chunk3[Table.Symbol.Schema];
        this.usedTables.push(
          schemaName === void 0 ? chunk3[Table.Symbol.Name] : schemaName + "." + chunk3[Table.Symbol.Name]
        );
      }
    }
  }
  static [entityKind] = "SQL";
  /** @internal */
  decoder = noopDecoder;
  shouldInlineParams = false;
  /** @internal */
  usedTables = [];
  append(query) {
    this.queryChunks.push(...query.queryChunks);
    return this;
  }
  toQuery(config) {
    return tracer.startActiveSpan("drizzle.buildSQL", (span) => {
      const query = this.buildQueryFromSourceParams(this.queryChunks, config);
      span?.setAttributes({
        "drizzle.query.text": query.sql,
        "drizzle.query.params": JSON.stringify(query.params)
      });
      return query;
    });
  }
  buildQueryFromSourceParams(chunks, _config) {
    const config = Object.assign({}, _config, {
      inlineParams: _config.inlineParams || this.shouldInlineParams,
      paramStartIndex: _config.paramStartIndex || { value: 0 }
    });
    const {
      casing,
      escapeName,
      escapeParam,
      prepareTyping,
      inlineParams,
      paramStartIndex
    } = config;
    return mergeQueries(chunks.map((chunk3) => {
      if (is(chunk3, StringChunk)) {
        return { sql: chunk3.value.join(""), params: [] };
      }
      if (is(chunk3, Name)) {
        return { sql: escapeName(chunk3.value), params: [] };
      }
      if (chunk3 === void 0) {
        return { sql: "", params: [] };
      }
      if (Array.isArray(chunk3)) {
        const result = [new StringChunk("(")];
        for (const [i, p] of chunk3.entries()) {
          result.push(p);
          if (i < chunk3.length - 1) {
            result.push(new StringChunk(", "));
          }
        }
        result.push(new StringChunk(")"));
        return this.buildQueryFromSourceParams(result, config);
      }
      if (is(chunk3, _SQL)) {
        return this.buildQueryFromSourceParams(chunk3.queryChunks, {
          ...config,
          inlineParams: inlineParams || chunk3.shouldInlineParams
        });
      }
      if (is(chunk3, Table)) {
        const schemaName = chunk3[Table.Symbol.Schema];
        const tableName = chunk3[Table.Symbol.Name];
        return {
          sql: schemaName === void 0 || chunk3[IsAlias] ? escapeName(tableName) : escapeName(schemaName) + "." + escapeName(tableName),
          params: []
        };
      }
      if (is(chunk3, Column)) {
        const columnName = casing.getColumnCasing(chunk3);
        if (_config.invokeSource === "indexes") {
          return { sql: escapeName(columnName), params: [] };
        }
        const schemaName = chunk3.table[Table.Symbol.Schema];
        return {
          sql: chunk3.table[IsAlias] || schemaName === void 0 ? escapeName(chunk3.table[Table.Symbol.Name]) + "." + escapeName(columnName) : escapeName(schemaName) + "." + escapeName(chunk3.table[Table.Symbol.Name]) + "." + escapeName(columnName),
          params: []
        };
      }
      if (is(chunk3, View)) {
        const schemaName = chunk3[ViewBaseConfig].schema;
        const viewName = chunk3[ViewBaseConfig].name;
        return {
          sql: schemaName === void 0 || chunk3[ViewBaseConfig].isAlias ? escapeName(viewName) : escapeName(schemaName) + "." + escapeName(viewName),
          params: []
        };
      }
      if (is(chunk3, Param)) {
        if (is(chunk3.value, Placeholder)) {
          return { sql: escapeParam(paramStartIndex.value++, chunk3), params: [chunk3], typings: ["none"] };
        }
        const mappedValue = chunk3.value === null ? null : chunk3.encoder.mapToDriverValue(chunk3.value);
        if (is(mappedValue, _SQL)) {
          return this.buildQueryFromSourceParams([mappedValue], config);
        }
        if (inlineParams) {
          return { sql: this.mapInlineParam(mappedValue, config), params: [] };
        }
        let typings = ["none"];
        if (prepareTyping) {
          typings = [prepareTyping(chunk3.encoder)];
        }
        return { sql: escapeParam(paramStartIndex.value++, mappedValue), params: [mappedValue], typings };
      }
      if (is(chunk3, Placeholder)) {
        return { sql: escapeParam(paramStartIndex.value++, chunk3), params: [chunk3], typings: ["none"] };
      }
      if (is(chunk3, _SQL.Aliased) && chunk3.fieldAlias !== void 0) {
        return { sql: escapeName(chunk3.fieldAlias), params: [] };
      }
      if (is(chunk3, Subquery)) {
        if (chunk3._.isWith) {
          return { sql: escapeName(chunk3._.alias), params: [] };
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk3._.sql,
          new StringChunk(") "),
          new Name(chunk3._.alias)
        ], config);
      }
      if (isPgEnum(chunk3)) {
        if (chunk3.schema) {
          return { sql: escapeName(chunk3.schema) + "." + escapeName(chunk3.enumName), params: [] };
        }
        return { sql: escapeName(chunk3.enumName), params: [] };
      }
      if (isSQLWrapper(chunk3)) {
        if (chunk3.shouldOmitSQLParens?.()) {
          return this.buildQueryFromSourceParams([chunk3.getSQL()], config);
        }
        return this.buildQueryFromSourceParams([
          new StringChunk("("),
          chunk3.getSQL(),
          new StringChunk(")")
        ], config);
      }
      if (inlineParams) {
        return { sql: this.mapInlineParam(chunk3, config), params: [] };
      }
      return { sql: escapeParam(paramStartIndex.value++, chunk3), params: [chunk3], typings: ["none"] };
    }));
  }
  mapInlineParam(chunk3, { escapeString }) {
    if (chunk3 === null) {
      return "null";
    }
    if (typeof chunk3 === "number" || typeof chunk3 === "boolean") {
      return chunk3.toString();
    }
    if (typeof chunk3 === "string") {
      return escapeString(chunk3);
    }
    if (typeof chunk3 === "object") {
      const mappedValueAsString = chunk3.toString();
      if (mappedValueAsString === "[object Object]") {
        return escapeString(JSON.stringify(chunk3));
      }
      return escapeString(mappedValueAsString);
    }
    throw new Error("Unexpected param value: " + chunk3);
  }
  getSQL() {
    return this;
  }
  as(alias) {
    if (alias === void 0) {
      return this;
    }
    return new _SQL.Aliased(this, alias);
  }
  mapWith(decoder) {
    this.decoder = typeof decoder === "function" ? { mapFromDriverValue: decoder } : decoder;
    return this;
  }
  inlineParams() {
    this.shouldInlineParams = true;
    return this;
  }
  /**
   * This method is used to conditionally include a part of the query.
   *
   * @param condition - Condition to check
   * @returns itself if the condition is `true`, otherwise `undefined`
   */
  if(condition) {
    return condition ? this : void 0;
  }
};
var Name = class {
  static {
    __name(this, "Name");
  }
  constructor(value) {
    this.value = value;
  }
  static [entityKind] = "Name";
  brand;
  getSQL() {
    return new SQL([this]);
  }
};
function isDriverValueEncoder(value) {
  return typeof value === "object" && value !== null && "mapToDriverValue" in value && typeof value.mapToDriverValue === "function";
}
__name(isDriverValueEncoder, "isDriverValueEncoder");
var noopDecoder = {
  mapFromDriverValue: /* @__PURE__ */ __name((value) => value, "mapFromDriverValue")
};
var noopEncoder = {
  mapToDriverValue: /* @__PURE__ */ __name((value) => value, "mapToDriverValue")
};
var noopMapper = {
  ...noopDecoder,
  ...noopEncoder
};
var Param = class {
  static {
    __name(this, "Param");
  }
  /**
   * @param value - Parameter value
   * @param encoder - Encoder to convert the value to a driver parameter
   */
  constructor(value, encoder2 = noopEncoder) {
    this.value = value;
    this.encoder = encoder2;
  }
  static [entityKind] = "Param";
  brand;
  getSQL() {
    return new SQL([this]);
  }
};
function sql(strings, ...params) {
  const queryChunks = [];
  if (params.length > 0 || strings.length > 0 && strings[0] !== "") {
    queryChunks.push(new StringChunk(strings[0]));
  }
  for (const [paramIndex, param2] of params.entries()) {
    queryChunks.push(param2, new StringChunk(strings[paramIndex + 1]));
  }
  return new SQL(queryChunks);
}
__name(sql, "sql");
((sql2) => {
  function empty() {
    return new SQL([]);
  }
  __name(empty, "empty");
  sql2.empty = empty;
  function fromList(list) {
    return new SQL(list);
  }
  __name(fromList, "fromList");
  sql2.fromList = fromList;
  function raw2(str2) {
    return new SQL([new StringChunk(str2)]);
  }
  __name(raw2, "raw");
  sql2.raw = raw2;
  function join(chunks, separator) {
    const result = [];
    for (const [i, chunk3] of chunks.entries()) {
      if (i > 0 && separator !== void 0) {
        result.push(separator);
      }
      result.push(chunk3);
    }
    return new SQL(result);
  }
  __name(join, "join");
  sql2.join = join;
  function identifier(value) {
    return new Name(value);
  }
  __name(identifier, "identifier");
  sql2.identifier = identifier;
  function placeholder2(name2) {
    return new Placeholder(name2);
  }
  __name(placeholder2, "placeholder2");
  sql2.placeholder = placeholder2;
  function param2(value, encoder2) {
    return new Param(value, encoder2);
  }
  __name(param2, "param2");
  sql2.param = param2;
})(sql || (sql = {}));
((SQL2) => {
  class Aliased {
    static {
      __name(this, "Aliased");
    }
    constructor(sql2, fieldAlias) {
      this.sql = sql2;
      this.fieldAlias = fieldAlias;
    }
    static [entityKind] = "SQL.Aliased";
    /** @internal */
    isSelectionField = false;
    getSQL() {
      return this.sql;
    }
    /** @internal */
    clone() {
      return new Aliased(this.sql, this.fieldAlias);
    }
  }
  SQL2.Aliased = Aliased;
})(SQL || (SQL = {}));
var Placeholder = class {
  static {
    __name(this, "Placeholder");
  }
  constructor(name2) {
    this.name = name2;
  }
  static [entityKind] = "Placeholder";
  getSQL() {
    return new SQL([this]);
  }
};
function fillPlaceholders(params, values) {
  return params.map((p) => {
    if (is(p, Placeholder)) {
      if (!(p.name in values)) {
        throw new Error(`No value for placeholder "${p.name}" was provided`);
      }
      return values[p.name];
    }
    if (is(p, Param) && is(p.value, Placeholder)) {
      if (!(p.value.name in values)) {
        throw new Error(`No value for placeholder "${p.value.name}" was provided`);
      }
      return p.encoder.mapToDriverValue(values[p.value.name]);
    }
    return p;
  });
}
__name(fillPlaceholders, "fillPlaceholders");
var IsDrizzleView = /* @__PURE__ */ Symbol.for("drizzle:IsDrizzleView");
var View = class {
  static {
    __name(this, "View");
  }
  static [entityKind] = "View";
  /** @internal */
  [ViewBaseConfig];
  /** @internal */
  [IsDrizzleView] = true;
  constructor({ name: name2, schema, selectedFields, query }) {
    this[ViewBaseConfig] = {
      name: name2,
      originalName: name2,
      schema,
      selectedFields,
      query,
      isExisting: !query,
      isAlias: false
    };
  }
  getSQL() {
    return new SQL([this]);
  }
};
Column.prototype.getSQL = function() {
  return new SQL([this]);
};
Table.prototype.getSQL = function() {
  return new SQL([this]);
};
Subquery.prototype.getSQL = function() {
  return new SQL([this]);
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/utils.js
function mapResultRow(columns, row, joinsNotNullableMap) {
  const nullifyMap = {};
  const result = columns.reduce(
    (result2, { path, field }, columnIndex) => {
      let decoder;
      if (is(field, Column)) {
        decoder = field;
      } else if (is(field, SQL)) {
        decoder = field.decoder;
      } else if (is(field, Subquery)) {
        decoder = field._.sql.decoder;
      } else {
        decoder = field.sql.decoder;
      }
      let node = result2;
      for (const [pathChunkIndex, pathChunk] of path.entries()) {
        if (pathChunkIndex < path.length - 1) {
          if (!(pathChunk in node)) {
            node[pathChunk] = {};
          }
          node = node[pathChunk];
        } else {
          const rawValue = row[columnIndex];
          const value = node[pathChunk] = rawValue === null ? null : decoder.mapFromDriverValue(rawValue);
          if (joinsNotNullableMap && is(field, Column) && path.length === 2) {
            const objectName = path[0];
            if (!(objectName in nullifyMap)) {
              nullifyMap[objectName] = value === null ? getTableName(field.table) : false;
            } else if (typeof nullifyMap[objectName] === "string" && nullifyMap[objectName] !== getTableName(field.table)) {
              nullifyMap[objectName] = false;
            }
          }
        }
      }
      return result2;
    },
    {}
  );
  if (joinsNotNullableMap && Object.keys(nullifyMap).length > 0) {
    for (const [objectName, tableName] of Object.entries(nullifyMap)) {
      if (typeof tableName === "string" && !joinsNotNullableMap[tableName]) {
        result[objectName] = null;
      }
    }
  }
  return result;
}
__name(mapResultRow, "mapResultRow");
function orderSelectedFields(fields, pathPrefix) {
  return Object.entries(fields).reduce((result, [name, field]) => {
    if (typeof name !== "string") {
      return result;
    }
    const newPath = pathPrefix ? [...pathPrefix, name] : [name];
    if (is(field, Column) || is(field, SQL) || is(field, SQL.Aliased) || is(field, Subquery)) {
      result.push({ path: newPath, field });
    } else if (is(field, Table)) {
      result.push(...orderSelectedFields(field[Table.Symbol.Columns], newPath));
    } else {
      result.push(...orderSelectedFields(field, newPath));
    }
    return result;
  }, []);
}
__name(orderSelectedFields, "orderSelectedFields");
function haveSameKeys(left, right) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  for (const [index2, key] of leftKeys.entries()) {
    if (key !== rightKeys[index2]) {
      return false;
    }
  }
  return true;
}
__name(haveSameKeys, "haveSameKeys");
function mapUpdateSet(table, values) {
  const entries = Object.entries(values).filter(([, value]) => value !== void 0).map(([key, value]) => {
    if (is(value, SQL) || is(value, Column)) {
      return [key, value];
    } else {
      return [key, new Param(value, table[Table.Symbol.Columns][key])];
    }
  });
  if (entries.length === 0) {
    throw new Error("No values to set");
  }
  return Object.fromEntries(entries);
}
__name(mapUpdateSet, "mapUpdateSet");
function applyMixins(baseClass, extendedClasses) {
  for (const extendedClass of extendedClasses) {
    for (const name of Object.getOwnPropertyNames(extendedClass.prototype)) {
      if (name === "constructor") continue;
      Object.defineProperty(
        baseClass.prototype,
        name,
        Object.getOwnPropertyDescriptor(extendedClass.prototype, name) || /* @__PURE__ */ Object.create(null)
      );
    }
  }
}
__name(applyMixins, "applyMixins");
function getTableColumns(table) {
  return table[Table.Symbol.Columns];
}
__name(getTableColumns, "getTableColumns");
function getTableLikeName(table) {
  return is(table, Subquery) ? table._.alias : is(table, View) ? table[ViewBaseConfig].name : is(table, SQL) ? void 0 : table[Table.Symbol.IsAlias] ? table[Table.Symbol.Name] : table[Table.Symbol.BaseName];
}
__name(getTableLikeName, "getTableLikeName");
function getColumnNameAndConfig(a, b) {
  return {
    name: typeof a === "string" && a.length > 0 ? a : "",
    config: typeof a === "object" ? a : b
  };
}
__name(getColumnNameAndConfig, "getColumnNameAndConfig");
var textDecoder = typeof TextDecoder === "undefined" ? null : new TextDecoder();

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/pg-core/table.js
var InlineForeignKeys = /* @__PURE__ */ Symbol.for("drizzle:PgInlineForeignKeys");
var EnableRLS = /* @__PURE__ */ Symbol.for("drizzle:EnableRLS");
var PgTable = class extends Table {
  static {
    __name(this, "PgTable");
  }
  static [entityKind] = "PgTable";
  /** @internal */
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys,
    EnableRLS
  });
  /**@internal */
  [InlineForeignKeys] = [];
  /** @internal */
  [EnableRLS] = false;
  /** @internal */
  [Table.Symbol.ExtraConfigBuilder] = void 0;
  /** @internal */
  [Table.Symbol.ExtraConfigColumns] = {};
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/pg-core/primary-keys.js
var PrimaryKeyBuilder = class {
  static {
    __name(this, "PrimaryKeyBuilder");
  }
  static [entityKind] = "PgPrimaryKeyBuilder";
  /** @internal */
  columns;
  /** @internal */
  name;
  constructor(columns, name) {
    this.columns = columns;
    this.name = name;
  }
  /** @internal */
  build(table) {
    return new PrimaryKey(table, this.columns, this.name);
  }
};
var PrimaryKey = class {
  static {
    __name(this, "PrimaryKey");
  }
  constructor(table, columns, name) {
    this.table = table;
    this.columns = columns;
    this.name = name;
  }
  static [entityKind] = "PgPrimaryKey";
  columns;
  name;
  getName() {
    return this.name ?? `${this.table[PgTable.Symbol.Name]}_${this.columns.map((column) => column.name).join("_")}_pk`;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sql/expressions/conditions.js
function bindIfParam(value, column) {
  if (isDriverValueEncoder(column) && !isSQLWrapper(value) && !is(value, Param) && !is(value, Placeholder) && !is(value, Column) && !is(value, Table) && !is(value, View)) {
    return new Param(value, column);
  }
  return value;
}
__name(bindIfParam, "bindIfParam");
var eq = /* @__PURE__ */ __name((left, right) => {
  return sql`${left} = ${bindIfParam(right, left)}`;
}, "eq");
var ne = /* @__PURE__ */ __name((left, right) => {
  return sql`${left} <> ${bindIfParam(right, left)}`;
}, "ne");
function and(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter(
    (c) => c !== void 0
  );
  if (conditions.length === 0) {
    return void 0;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" and ")),
    new StringChunk(")")
  ]);
}
__name(and, "and");
function or(...unfilteredConditions) {
  const conditions = unfilteredConditions.filter(
    (c) => c !== void 0
  );
  if (conditions.length === 0) {
    return void 0;
  }
  if (conditions.length === 1) {
    return new SQL(conditions);
  }
  return new SQL([
    new StringChunk("("),
    sql.join(conditions, new StringChunk(" or ")),
    new StringChunk(")")
  ]);
}
__name(or, "or");
function not(condition) {
  return sql`not ${condition}`;
}
__name(not, "not");
var gt = /* @__PURE__ */ __name((left, right) => {
  return sql`${left} > ${bindIfParam(right, left)}`;
}, "gt");
var gte = /* @__PURE__ */ __name((left, right) => {
  return sql`${left} >= ${bindIfParam(right, left)}`;
}, "gte");
var lt = /* @__PURE__ */ __name((left, right) => {
  return sql`${left} < ${bindIfParam(right, left)}`;
}, "lt");
var lte = /* @__PURE__ */ __name((left, right) => {
  return sql`${left} <= ${bindIfParam(right, left)}`;
}, "lte");
function inArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`false`;
    }
    return sql`${column} in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} in ${bindIfParam(values, column)}`;
}
__name(inArray, "inArray");
function notInArray(column, values) {
  if (Array.isArray(values)) {
    if (values.length === 0) {
      return sql`true`;
    }
    return sql`${column} not in ${values.map((v) => bindIfParam(v, column))}`;
  }
  return sql`${column} not in ${bindIfParam(values, column)}`;
}
__name(notInArray, "notInArray");
function isNull(value) {
  return sql`${value} is null`;
}
__name(isNull, "isNull");
function isNotNull(value) {
  return sql`${value} is not null`;
}
__name(isNotNull, "isNotNull");
function exists(subquery) {
  return sql`exists ${subquery}`;
}
__name(exists, "exists");
function notExists(subquery) {
  return sql`not exists ${subquery}`;
}
__name(notExists, "notExists");
function between(column, min, max) {
  return sql`${column} between ${bindIfParam(min, column)} and ${bindIfParam(
    max,
    column
  )}`;
}
__name(between, "between");
function notBetween(column, min, max) {
  return sql`${column} not between ${bindIfParam(
    min,
    column
  )} and ${bindIfParam(max, column)}`;
}
__name(notBetween, "notBetween");
function like(column, value) {
  return sql`${column} like ${value}`;
}
__name(like, "like");
function notLike(column, value) {
  return sql`${column} not like ${value}`;
}
__name(notLike, "notLike");
function ilike(column, value) {
  return sql`${column} ilike ${value}`;
}
__name(ilike, "ilike");
function notIlike(column, value) {
  return sql`${column} not ilike ${value}`;
}
__name(notIlike, "notIlike");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sql/expressions/select.js
function asc(column) {
  return sql`${column} asc`;
}
__name(asc, "asc");
function desc(column) {
  return sql`${column} desc`;
}
__name(desc, "desc");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/relations.js
var Relation = class {
  static {
    __name(this, "Relation");
  }
  constructor(sourceTable, referencedTable, relationName) {
    this.sourceTable = sourceTable;
    this.referencedTable = referencedTable;
    this.relationName = relationName;
    this.referencedTableName = referencedTable[Table.Symbol.Name];
  }
  static [entityKind] = "Relation";
  referencedTableName;
  fieldName;
};
var Relations = class {
  static {
    __name(this, "Relations");
  }
  constructor(table, config) {
    this.table = table;
    this.config = config;
  }
  static [entityKind] = "Relations";
};
var One = class _One extends Relation {
  static {
    __name(this, "One");
  }
  constructor(sourceTable, referencedTable, config, isNullable) {
    super(sourceTable, referencedTable, config?.relationName);
    this.config = config;
    this.isNullable = isNullable;
  }
  static [entityKind] = "One";
  withFieldName(fieldName) {
    const relation = new _One(
      this.sourceTable,
      this.referencedTable,
      this.config,
      this.isNullable
    );
    relation.fieldName = fieldName;
    return relation;
  }
};
var Many = class _Many extends Relation {
  static {
    __name(this, "Many");
  }
  constructor(sourceTable, referencedTable, config) {
    super(sourceTable, referencedTable, config?.relationName);
    this.config = config;
  }
  static [entityKind] = "Many";
  withFieldName(fieldName) {
    const relation = new _Many(
      this.sourceTable,
      this.referencedTable,
      this.config
    );
    relation.fieldName = fieldName;
    return relation;
  }
};
function getOperators() {
  return {
    and,
    between,
    eq,
    exists,
    gt,
    gte,
    ilike,
    inArray,
    isNull,
    isNotNull,
    like,
    lt,
    lte,
    ne,
    not,
    notBetween,
    notExists,
    notLike,
    notIlike,
    notInArray,
    or,
    sql
  };
}
__name(getOperators, "getOperators");
function getOrderByOperators() {
  return {
    sql,
    asc,
    desc
  };
}
__name(getOrderByOperators, "getOrderByOperators");
function extractTablesRelationalConfig(schema, configHelpers) {
  if (Object.keys(schema).length === 1 && "default" in schema && !is(schema["default"], Table)) {
    schema = schema["default"];
  }
  const tableNamesMap = {};
  const relationsBuffer = {};
  const tablesConfig = {};
  for (const [key, value] of Object.entries(schema)) {
    if (is(value, Table)) {
      const dbName = getTableUniqueName(value);
      const bufferedRelations = relationsBuffer[dbName];
      tableNamesMap[dbName] = key;
      tablesConfig[key] = {
        tsName: key,
        dbName: value[Table.Symbol.Name],
        schema: value[Table.Symbol.Schema],
        columns: value[Table.Symbol.Columns],
        relations: bufferedRelations?.relations ?? {},
        primaryKey: bufferedRelations?.primaryKey ?? []
      };
      for (const column of Object.values(
        value[Table.Symbol.Columns]
      )) {
        if (column.primary) {
          tablesConfig[key].primaryKey.push(column);
        }
      }
      const extraConfig = value[Table.Symbol.ExtraConfigBuilder]?.(value[Table.Symbol.ExtraConfigColumns]);
      if (extraConfig) {
        for (const configEntry of Object.values(extraConfig)) {
          if (is(configEntry, PrimaryKeyBuilder)) {
            tablesConfig[key].primaryKey.push(...configEntry.columns);
          }
        }
      }
    } else if (is(value, Relations)) {
      const dbName = getTableUniqueName(value.table);
      const tableName = tableNamesMap[dbName];
      const relations2 = value.config(
        configHelpers(value.table)
      );
      let primaryKey2;
      for (const [relationName, relation] of Object.entries(relations2)) {
        if (tableName) {
          const tableConfig = tablesConfig[tableName];
          tableConfig.relations[relationName] = relation;
          if (primaryKey2) {
            tableConfig.primaryKey.push(...primaryKey2);
          }
        } else {
          if (!(dbName in relationsBuffer)) {
            relationsBuffer[dbName] = {
              relations: {},
              primaryKey: primaryKey2
            };
          }
          relationsBuffer[dbName].relations[relationName] = relation;
        }
      }
    }
  }
  return { tables: tablesConfig, tableNamesMap };
}
__name(extractTablesRelationalConfig, "extractTablesRelationalConfig");
function createOne(sourceTable) {
  return /* @__PURE__ */ __name(function one(table, config) {
    return new One(
      sourceTable,
      table,
      config,
      config?.fields.reduce((res, f) => res && f.notNull, true) ?? false
    );
  }, "one");
}
__name(createOne, "createOne");
function createMany(sourceTable) {
  return /* @__PURE__ */ __name(function many(referencedTable, config) {
    return new Many(sourceTable, referencedTable, config);
  }, "many");
}
__name(createMany, "createMany");
function normalizeRelation(schema, tableNamesMap, relation) {
  if (is(relation, One) && relation.config) {
    return {
      fields: relation.config.fields,
      references: relation.config.references
    };
  }
  const referencedTableTsName = tableNamesMap[getTableUniqueName(relation.referencedTable)];
  if (!referencedTableTsName) {
    throw new Error(
      `Table "${relation.referencedTable[Table.Symbol.Name]}" not found in schema`
    );
  }
  const referencedTableConfig = schema[referencedTableTsName];
  if (!referencedTableConfig) {
    throw new Error(`Table "${referencedTableTsName}" not found in schema`);
  }
  const sourceTable = relation.sourceTable;
  const sourceTableTsName = tableNamesMap[getTableUniqueName(sourceTable)];
  if (!sourceTableTsName) {
    throw new Error(
      `Table "${sourceTable[Table.Symbol.Name]}" not found in schema`
    );
  }
  const reverseRelations = [];
  for (const referencedTableRelation of Object.values(
    referencedTableConfig.relations
  )) {
    if (relation.relationName && relation !== referencedTableRelation && referencedTableRelation.relationName === relation.relationName || !relation.relationName && referencedTableRelation.referencedTable === relation.sourceTable) {
      reverseRelations.push(referencedTableRelation);
    }
  }
  if (reverseRelations.length > 1) {
    throw relation.relationName ? new Error(
      `There are multiple relations with name "${relation.relationName}" in table "${referencedTableTsName}"`
    ) : new Error(
      `There are multiple relations between "${referencedTableTsName}" and "${relation.sourceTable[Table.Symbol.Name]}". Please specify relation name`
    );
  }
  if (reverseRelations[0] && is(reverseRelations[0], One) && reverseRelations[0].config) {
    return {
      fields: reverseRelations[0].config.references,
      references: reverseRelations[0].config.fields
    };
  }
  throw new Error(
    `There is not enough information to infer relation "${sourceTableTsName}.${relation.fieldName}"`
  );
}
__name(normalizeRelation, "normalizeRelation");
function createTableRelationsHelpers(sourceTable) {
  return {
    one: createOne(sourceTable),
    many: createMany(sourceTable)
  };
}
__name(createTableRelationsHelpers, "createTableRelationsHelpers");
function mapRelationalRow(tablesConfig, tableConfig, row, buildQueryResultSelection, mapColumnValue = (value) => value) {
  const result = {};
  for (const [
    selectionItemIndex,
    selectionItem
  ] of buildQueryResultSelection.entries()) {
    if (selectionItem.isJson) {
      const relation = tableConfig.relations[selectionItem.tsKey];
      const rawSubRows = row[selectionItemIndex];
      const subRows = typeof rawSubRows === "string" ? JSON.parse(rawSubRows) : rawSubRows;
      result[selectionItem.tsKey] = is(relation, One) ? subRows && mapRelationalRow(
        tablesConfig,
        tablesConfig[selectionItem.relationTableTsKey],
        subRows,
        selectionItem.selection,
        mapColumnValue
      ) : subRows.map(
        (subRow) => mapRelationalRow(
          tablesConfig,
          tablesConfig[selectionItem.relationTableTsKey],
          subRow,
          selectionItem.selection,
          mapColumnValue
        )
      );
    } else {
      const value = mapColumnValue(row[selectionItemIndex]);
      const field = selectionItem.field;
      let decoder;
      if (is(field, Column)) {
        decoder = field;
      } else if (is(field, SQL)) {
        decoder = field.decoder;
      } else {
        decoder = field.sql.decoder;
      }
      result[selectionItem.tsKey] = value === null ? null : decoder.mapFromDriverValue(value);
    }
  }
  return result;
}
__name(mapRelationalRow, "mapRelationalRow");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/alias.js
var ColumnAliasProxyHandler = class {
  static {
    __name(this, "ColumnAliasProxyHandler");
  }
  constructor(table) {
    this.table = table;
  }
  static [entityKind] = "ColumnAliasProxyHandler";
  get(columnObj, prop) {
    if (prop === "table") {
      return this.table;
    }
    return columnObj[prop];
  }
};
var TableAliasProxyHandler = class {
  static {
    __name(this, "TableAliasProxyHandler");
  }
  constructor(alias, replaceOriginalName) {
    this.alias = alias;
    this.replaceOriginalName = replaceOriginalName;
  }
  static [entityKind] = "TableAliasProxyHandler";
  get(target, prop) {
    if (prop === Table.Symbol.IsAlias) {
      return true;
    }
    if (prop === Table.Symbol.Name) {
      return this.alias;
    }
    if (this.replaceOriginalName && prop === Table.Symbol.OriginalName) {
      return this.alias;
    }
    if (prop === ViewBaseConfig) {
      return {
        ...target[ViewBaseConfig],
        name: this.alias,
        isAlias: true
      };
    }
    if (prop === Table.Symbol.Columns) {
      const columns = target[Table.Symbol.Columns];
      if (!columns) {
        return columns;
      }
      const proxiedColumns = {};
      Object.keys(columns).map((key) => {
        proxiedColumns[key] = new Proxy(
          columns[key],
          new ColumnAliasProxyHandler(new Proxy(target, this))
        );
      });
      return proxiedColumns;
    }
    const value = target[prop];
    if (is(value, Column)) {
      return new Proxy(value, new ColumnAliasProxyHandler(new Proxy(target, this)));
    }
    return value;
  }
};
var RelationTableAliasProxyHandler = class {
  static {
    __name(this, "RelationTableAliasProxyHandler");
  }
  constructor(alias) {
    this.alias = alias;
  }
  static [entityKind] = "RelationTableAliasProxyHandler";
  get(target, prop) {
    if (prop === "sourceTable") {
      return aliasedTable(target.sourceTable, this.alias);
    }
    return target[prop];
  }
};
function aliasedTable(table, tableAlias) {
  return new Proxy(table, new TableAliasProxyHandler(tableAlias, false));
}
__name(aliasedTable, "aliasedTable");
function aliasedTableColumn(column, tableAlias) {
  return new Proxy(
    column,
    new ColumnAliasProxyHandler(new Proxy(column.table, new TableAliasProxyHandler(tableAlias, false)))
  );
}
__name(aliasedTableColumn, "aliasedTableColumn");
function mapColumnsInAliasedSQLToAlias(query, alias) {
  return new SQL.Aliased(mapColumnsInSQLToAlias(query.sql, alias), query.fieldAlias);
}
__name(mapColumnsInAliasedSQLToAlias, "mapColumnsInAliasedSQLToAlias");
function mapColumnsInSQLToAlias(query, alias) {
  return sql.join(query.queryChunks.map((c) => {
    if (is(c, Column)) {
      return aliasedTableColumn(c, alias);
    }
    if (is(c, SQL)) {
      return mapColumnsInSQLToAlias(c, alias);
    }
    if (is(c, SQL.Aliased)) {
      return mapColumnsInAliasedSQLToAlias(c, alias);
    }
    return c;
  }));
}
__name(mapColumnsInSQLToAlias, "mapColumnsInSQLToAlias");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/selection-proxy.js
var SelectionProxyHandler = class _SelectionProxyHandler {
  static {
    __name(this, "SelectionProxyHandler");
  }
  static [entityKind] = "SelectionProxyHandler";
  config;
  constructor(config) {
    this.config = { ...config };
  }
  get(subquery, prop) {
    if (prop === "_") {
      return {
        ...subquery["_"],
        selectedFields: new Proxy(
          subquery._.selectedFields,
          this
        )
      };
    }
    if (prop === ViewBaseConfig) {
      return {
        ...subquery[ViewBaseConfig],
        selectedFields: new Proxy(
          subquery[ViewBaseConfig].selectedFields,
          this
        )
      };
    }
    if (typeof prop === "symbol") {
      return subquery[prop];
    }
    const columns = is(subquery, Subquery) ? subquery._.selectedFields : is(subquery, View) ? subquery[ViewBaseConfig].selectedFields : subquery;
    const value = columns[prop];
    if (is(value, SQL.Aliased)) {
      if (this.config.sqlAliasedBehavior === "sql" && !value.isSelectionField) {
        return value.sql;
      }
      const newValue = value.clone();
      newValue.isSelectionField = true;
      return newValue;
    }
    if (is(value, SQL)) {
      if (this.config.sqlBehavior === "sql") {
        return value;
      }
      throw new Error(
        `You tried to reference "${prop}" field from a subquery, which is a raw SQL field, but it doesn't have an alias declared. Please add an alias to the field using ".as('alias')" method.`
      );
    }
    if (is(value, Column)) {
      if (this.config.alias) {
        return new Proxy(
          value,
          new ColumnAliasProxyHandler(
            new Proxy(
              value.table,
              new TableAliasProxyHandler(this.config.alias, this.config.replaceOriginalName ?? false)
            )
          )
        );
      }
      return value;
    }
    if (typeof value !== "object" || value === null) {
      return value;
    }
    return new Proxy(value, new _SelectionProxyHandler(this.config));
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/query-promise.js
var QueryPromise = class {
  static {
    __name(this, "QueryPromise");
  }
  static [entityKind] = "QueryPromise";
  [Symbol.toStringTag] = "QueryPromise";
  catch(onRejected) {
    return this.then(void 0, onRejected);
  }
  finally(onFinally) {
    return this.then(
      (value) => {
        onFinally?.();
        return value;
      },
      (reason) => {
        onFinally?.();
        throw reason;
      }
    );
  }
  then(onFulfilled, onRejected) {
    return this.execute().then(onFulfilled, onRejected);
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/foreign-keys.js
var ForeignKeyBuilder2 = class {
  static {
    __name(this, "ForeignKeyBuilder");
  }
  static [entityKind] = "SQLiteForeignKeyBuilder";
  /** @internal */
  reference;
  /** @internal */
  _onUpdate;
  /** @internal */
  _onDelete;
  constructor(config, actions) {
    this.reference = () => {
      const { name, columns, foreignColumns } = config();
      return { name, columns, foreignTable: foreignColumns[0].table, foreignColumns };
    };
    if (actions) {
      this._onUpdate = actions.onUpdate;
      this._onDelete = actions.onDelete;
    }
  }
  onUpdate(action) {
    this._onUpdate = action;
    return this;
  }
  onDelete(action) {
    this._onDelete = action;
    return this;
  }
  /** @internal */
  build(table) {
    return new ForeignKey2(table, this);
  }
};
var ForeignKey2 = class {
  static {
    __name(this, "ForeignKey");
  }
  constructor(table, builder) {
    this.table = table;
    this.reference = builder.reference;
    this.onUpdate = builder._onUpdate;
    this.onDelete = builder._onDelete;
  }
  static [entityKind] = "SQLiteForeignKey";
  reference;
  onUpdate;
  onDelete;
  getName() {
    const { name, columns, foreignColumns } = this.reference();
    const columnNames = columns.map((column) => column.name);
    const foreignColumnNames = foreignColumns.map((column) => column.name);
    const chunks = [
      this.table[TableName],
      ...columnNames,
      foreignColumns[0].table[TableName],
      ...foreignColumnNames
    ];
    return name ?? `${chunks.join("_")}_fk`;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/unique-constraint.js
function uniqueKeyName2(table, columns) {
  return `${table[TableName]}_${columns.join("_")}_unique`;
}
__name(uniqueKeyName2, "uniqueKeyName");
var UniqueConstraintBuilder2 = class {
  static {
    __name(this, "UniqueConstraintBuilder");
  }
  constructor(columns, name) {
    this.name = name;
    this.columns = columns;
  }
  static [entityKind] = "SQLiteUniqueConstraintBuilder";
  /** @internal */
  columns;
  /** @internal */
  build(table) {
    return new UniqueConstraint2(table, this.columns, this.name);
  }
};
var UniqueOnConstraintBuilder2 = class {
  static {
    __name(this, "UniqueOnConstraintBuilder");
  }
  static [entityKind] = "SQLiteUniqueOnConstraintBuilder";
  /** @internal */
  name;
  constructor(name) {
    this.name = name;
  }
  on(...columns) {
    return new UniqueConstraintBuilder2(columns, this.name);
  }
};
var UniqueConstraint2 = class {
  static {
    __name(this, "UniqueConstraint");
  }
  constructor(table, columns, name) {
    this.table = table;
    this.columns = columns;
    this.name = name ?? uniqueKeyName2(this.table, this.columns.map((column) => column.name));
  }
  static [entityKind] = "SQLiteUniqueConstraint";
  columns;
  name;
  getName() {
    return this.name;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/common.js
var SQLiteColumnBuilder = class extends ColumnBuilder {
  static {
    __name(this, "SQLiteColumnBuilder");
  }
  static [entityKind] = "SQLiteColumnBuilder";
  foreignKeyConfigs = [];
  references(ref2, actions = {}) {
    this.foreignKeyConfigs.push({ ref: ref2, actions });
    return this;
  }
  unique(name) {
    this.config.isUnique = true;
    this.config.uniqueName = name;
    return this;
  }
  generatedAlwaysAs(as, config) {
    this.config.generated = {
      as,
      type: "always",
      mode: config?.mode ?? "virtual"
    };
    return this;
  }
  /** @internal */
  buildForeignKeys(column, table) {
    return this.foreignKeyConfigs.map(({ ref: ref2, actions }) => {
      return ((ref22, actions2) => {
        const builder = new ForeignKeyBuilder2(() => {
          const foreignColumn = ref22();
          return { columns: [column], foreignColumns: [foreignColumn] };
        });
        if (actions2.onUpdate) {
          builder.onUpdate(actions2.onUpdate);
        }
        if (actions2.onDelete) {
          builder.onDelete(actions2.onDelete);
        }
        return builder.build(table);
      })(ref2, actions);
    });
  }
};
var SQLiteColumn = class extends Column {
  static {
    __name(this, "SQLiteColumn");
  }
  constructor(table, config) {
    if (!config.uniqueName) {
      config.uniqueName = uniqueKeyName2(table, [config.name]);
    }
    super(table, config);
    this.table = table;
  }
  static [entityKind] = "SQLiteColumn";
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/blob.js
var SQLiteBigIntBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteBigIntBuilder");
  }
  static [entityKind] = "SQLiteBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteBigInt");
  }
  /** @internal */
  build(table) {
    return new SQLiteBigInt(table, this.config);
  }
};
var SQLiteBigInt = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteBigInt");
  }
  static [entityKind] = "SQLiteBigInt";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return BigInt(buf.toString("utf8"));
    }
    return BigInt(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(value.toString());
  }
};
var SQLiteBlobJsonBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteBlobJsonBuilder");
  }
  static [entityKind] = "SQLiteBlobJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteBlobJson");
  }
  /** @internal */
  build(table) {
    return new SQLiteBlobJson(
      table,
      this.config
    );
  }
};
var SQLiteBlobJson = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteBlobJson");
  }
  static [entityKind] = "SQLiteBlobJson";
  getSQLType() {
    return "blob";
  }
  mapFromDriverValue(value) {
    if (typeof Buffer !== "undefined" && Buffer.from) {
      const buf = Buffer.isBuffer(value) ? value : value instanceof ArrayBuffer ? Buffer.from(value) : value.buffer ? Buffer.from(value.buffer, value.byteOffset, value.byteLength) : Buffer.from(value);
      return JSON.parse(buf.toString("utf8"));
    }
    return JSON.parse(textDecoder.decode(value));
  }
  mapToDriverValue(value) {
    return Buffer.from(JSON.stringify(value));
  }
};
var SQLiteBlobBufferBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteBlobBufferBuilder");
  }
  static [entityKind] = "SQLiteBlobBufferBuilder";
  constructor(name) {
    super(name, "buffer", "SQLiteBlobBuffer");
  }
  /** @internal */
  build(table) {
    return new SQLiteBlobBuffer(table, this.config);
  }
};
var SQLiteBlobBuffer = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteBlobBuffer");
  }
  static [entityKind] = "SQLiteBlobBuffer";
  mapFromDriverValue(value) {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    return Buffer.from(value);
  }
  getSQLType() {
    return "blob";
  }
};
function blob(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "json") {
    return new SQLiteBlobJsonBuilder(name);
  }
  if (config?.mode === "bigint") {
    return new SQLiteBigIntBuilder(name);
  }
  return new SQLiteBlobBufferBuilder(name);
}
__name(blob, "blob");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/custom.js
var SQLiteCustomColumnBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteCustomColumnBuilder");
  }
  static [entityKind] = "SQLiteCustomColumnBuilder";
  constructor(name, fieldConfig, customTypeParams) {
    super(name, "custom", "SQLiteCustomColumn");
    this.config.fieldConfig = fieldConfig;
    this.config.customTypeParams = customTypeParams;
  }
  /** @internal */
  build(table) {
    return new SQLiteCustomColumn(
      table,
      this.config
    );
  }
};
var SQLiteCustomColumn = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteCustomColumn");
  }
  static [entityKind] = "SQLiteCustomColumn";
  sqlName;
  mapTo;
  mapFrom;
  constructor(table, config) {
    super(table, config);
    this.sqlName = config.customTypeParams.dataType(config.fieldConfig);
    this.mapTo = config.customTypeParams.toDriver;
    this.mapFrom = config.customTypeParams.fromDriver;
  }
  getSQLType() {
    return this.sqlName;
  }
  mapFromDriverValue(value) {
    return typeof this.mapFrom === "function" ? this.mapFrom(value) : value;
  }
  mapToDriverValue(value) {
    return typeof this.mapTo === "function" ? this.mapTo(value) : value;
  }
};
function customType(customTypeParams) {
  return (a, b) => {
    const { name, config } = getColumnNameAndConfig(a, b);
    return new SQLiteCustomColumnBuilder(
      name,
      config,
      customTypeParams
    );
  };
}
__name(customType, "customType");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/integer.js
var SQLiteBaseIntegerBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteBaseIntegerBuilder");
  }
  static [entityKind] = "SQLiteBaseIntegerBuilder";
  constructor(name, dataType, columnType) {
    super(name, dataType, columnType);
    this.config.autoIncrement = false;
  }
  primaryKey(config) {
    if (config?.autoIncrement) {
      this.config.autoIncrement = true;
    }
    this.config.hasDefault = true;
    return super.primaryKey();
  }
};
var SQLiteBaseInteger = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteBaseInteger");
  }
  static [entityKind] = "SQLiteBaseInteger";
  autoIncrement = this.config.autoIncrement;
  getSQLType() {
    return "integer";
  }
};
var SQLiteIntegerBuilder = class extends SQLiteBaseIntegerBuilder {
  static {
    __name(this, "SQLiteIntegerBuilder");
  }
  static [entityKind] = "SQLiteIntegerBuilder";
  constructor(name) {
    super(name, "number", "SQLiteInteger");
  }
  build(table) {
    return new SQLiteInteger(
      table,
      this.config
    );
  }
};
var SQLiteInteger = class extends SQLiteBaseInteger {
  static {
    __name(this, "SQLiteInteger");
  }
  static [entityKind] = "SQLiteInteger";
};
var SQLiteTimestampBuilder = class extends SQLiteBaseIntegerBuilder {
  static {
    __name(this, "SQLiteTimestampBuilder");
  }
  static [entityKind] = "SQLiteTimestampBuilder";
  constructor(name, mode) {
    super(name, "date", "SQLiteTimestamp");
    this.config.mode = mode;
  }
  /**
   * @deprecated Use `default()` with your own expression instead.
   *
   * Adds `DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer))` to the column, which is the current epoch timestamp in milliseconds.
   */
  defaultNow() {
    return this.default(sql`(cast((julianday('now') - 2440587.5)*86400000 as integer))`);
  }
  build(table) {
    return new SQLiteTimestamp(
      table,
      this.config
    );
  }
};
var SQLiteTimestamp = class extends SQLiteBaseInteger {
  static {
    __name(this, "SQLiteTimestamp");
  }
  static [entityKind] = "SQLiteTimestamp";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    if (this.config.mode === "timestamp") {
      return new Date(value * 1e3);
    }
    return new Date(value);
  }
  mapToDriverValue(value) {
    const unix = value.getTime();
    if (this.config.mode === "timestamp") {
      return Math.floor(unix / 1e3);
    }
    return unix;
  }
};
var SQLiteBooleanBuilder = class extends SQLiteBaseIntegerBuilder {
  static {
    __name(this, "SQLiteBooleanBuilder");
  }
  static [entityKind] = "SQLiteBooleanBuilder";
  constructor(name, mode) {
    super(name, "boolean", "SQLiteBoolean");
    this.config.mode = mode;
  }
  build(table) {
    return new SQLiteBoolean(
      table,
      this.config
    );
  }
};
var SQLiteBoolean = class extends SQLiteBaseInteger {
  static {
    __name(this, "SQLiteBoolean");
  }
  static [entityKind] = "SQLiteBoolean";
  mode = this.config.mode;
  mapFromDriverValue(value) {
    return Number(value) === 1;
  }
  mapToDriverValue(value) {
    return value ? 1 : 0;
  }
};
function integer(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config?.mode === "timestamp" || config?.mode === "timestamp_ms") {
    return new SQLiteTimestampBuilder(name, config.mode);
  }
  if (config?.mode === "boolean") {
    return new SQLiteBooleanBuilder(name, config.mode);
  }
  return new SQLiteIntegerBuilder(name);
}
__name(integer, "integer");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/numeric.js
var SQLiteNumericBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteNumericBuilder");
  }
  static [entityKind] = "SQLiteNumericBuilder";
  constructor(name) {
    super(name, "string", "SQLiteNumeric");
  }
  /** @internal */
  build(table) {
    return new SQLiteNumeric(
      table,
      this.config
    );
  }
};
var SQLiteNumeric = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteNumeric");
  }
  static [entityKind] = "SQLiteNumeric";
  mapFromDriverValue(value) {
    if (typeof value === "string") return value;
    return String(value);
  }
  getSQLType() {
    return "numeric";
  }
};
var SQLiteNumericNumberBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteNumericNumberBuilder");
  }
  static [entityKind] = "SQLiteNumericNumberBuilder";
  constructor(name) {
    super(name, "number", "SQLiteNumericNumber");
  }
  /** @internal */
  build(table) {
    return new SQLiteNumericNumber(
      table,
      this.config
    );
  }
};
var SQLiteNumericNumber = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteNumericNumber");
  }
  static [entityKind] = "SQLiteNumericNumber";
  mapFromDriverValue(value) {
    if (typeof value === "number") return value;
    return Number(value);
  }
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
};
var SQLiteNumericBigIntBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteNumericBigIntBuilder");
  }
  static [entityKind] = "SQLiteNumericBigIntBuilder";
  constructor(name) {
    super(name, "bigint", "SQLiteNumericBigInt");
  }
  /** @internal */
  build(table) {
    return new SQLiteNumericBigInt(
      table,
      this.config
    );
  }
};
var SQLiteNumericBigInt = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteNumericBigInt");
  }
  static [entityKind] = "SQLiteNumericBigInt";
  mapFromDriverValue = BigInt;
  mapToDriverValue = String;
  getSQLType() {
    return "numeric";
  }
};
function numeric(a, b) {
  const { name, config } = getColumnNameAndConfig(a, b);
  const mode = config?.mode;
  return mode === "number" ? new SQLiteNumericNumberBuilder(name) : mode === "bigint" ? new SQLiteNumericBigIntBuilder(name) : new SQLiteNumericBuilder(name);
}
__name(numeric, "numeric");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/real.js
var SQLiteRealBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteRealBuilder");
  }
  static [entityKind] = "SQLiteRealBuilder";
  constructor(name) {
    super(name, "number", "SQLiteReal");
  }
  /** @internal */
  build(table) {
    return new SQLiteReal(table, this.config);
  }
};
var SQLiteReal = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteReal");
  }
  static [entityKind] = "SQLiteReal";
  getSQLType() {
    return "real";
  }
};
function real(name) {
  return new SQLiteRealBuilder(name ?? "");
}
__name(real, "real");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/text.js
var SQLiteTextBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteTextBuilder");
  }
  static [entityKind] = "SQLiteTextBuilder";
  constructor(name, config) {
    super(name, "string", "SQLiteText");
    this.config.enumValues = config.enum;
    this.config.length = config.length;
  }
  /** @internal */
  build(table) {
    return new SQLiteText(
      table,
      this.config
    );
  }
};
var SQLiteText = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteText");
  }
  static [entityKind] = "SQLiteText";
  enumValues = this.config.enumValues;
  length = this.config.length;
  constructor(table, config) {
    super(table, config);
  }
  getSQLType() {
    return `text${this.config.length ? `(${this.config.length})` : ""}`;
  }
};
var SQLiteTextJsonBuilder = class extends SQLiteColumnBuilder {
  static {
    __name(this, "SQLiteTextJsonBuilder");
  }
  static [entityKind] = "SQLiteTextJsonBuilder";
  constructor(name) {
    super(name, "json", "SQLiteTextJson");
  }
  /** @internal */
  build(table) {
    return new SQLiteTextJson(
      table,
      this.config
    );
  }
};
var SQLiteTextJson = class extends SQLiteColumn {
  static {
    __name(this, "SQLiteTextJson");
  }
  static [entityKind] = "SQLiteTextJson";
  getSQLType() {
    return "text";
  }
  mapFromDriverValue(value) {
    return JSON.parse(value);
  }
  mapToDriverValue(value) {
    return JSON.stringify(value);
  }
};
function text(a, b = {}) {
  const { name, config } = getColumnNameAndConfig(a, b);
  if (config.mode === "json") {
    return new SQLiteTextJsonBuilder(name);
  }
  return new SQLiteTextBuilder(name, config);
}
__name(text, "text");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/columns/all.js
function getSQLiteColumnBuilders() {
  return {
    blob,
    customType,
    integer,
    numeric,
    real,
    text
  };
}
__name(getSQLiteColumnBuilders, "getSQLiteColumnBuilders");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/table.js
var InlineForeignKeys2 = /* @__PURE__ */ Symbol.for("drizzle:SQLiteInlineForeignKeys");
var SQLiteTable = class extends Table {
  static {
    __name(this, "SQLiteTable");
  }
  static [entityKind] = "SQLiteTable";
  /** @internal */
  static Symbol = Object.assign({}, Table.Symbol, {
    InlineForeignKeys: InlineForeignKeys2
  });
  /** @internal */
  [Table.Symbol.Columns];
  /** @internal */
  [InlineForeignKeys2] = [];
  /** @internal */
  [Table.Symbol.ExtraConfigBuilder] = void 0;
};
function sqliteTableBase(name, columns, extraConfig, schema, baseName = name) {
  const rawTable = new SQLiteTable(name, schema, baseName);
  const parsedColumns = typeof columns === "function" ? columns(getSQLiteColumnBuilders()) : columns;
  const builtColumns = Object.fromEntries(
    Object.entries(parsedColumns).map(([name2, colBuilderBase]) => {
      const colBuilder = colBuilderBase;
      colBuilder.setName(name2);
      const column = colBuilder.build(rawTable);
      rawTable[InlineForeignKeys2].push(...colBuilder.buildForeignKeys(column, rawTable));
      return [name2, column];
    })
  );
  const table = Object.assign(rawTable, builtColumns);
  table[Table.Symbol.Columns] = builtColumns;
  table[Table.Symbol.ExtraConfigColumns] = builtColumns;
  if (extraConfig) {
    table[SQLiteTable.Symbol.ExtraConfigBuilder] = extraConfig;
  }
  return table;
}
__name(sqliteTableBase, "sqliteTableBase");
var sqliteTable = /* @__PURE__ */ __name((name, columns, extraConfig) => {
  return sqliteTableBase(name, columns, extraConfig);
}, "sqliteTable");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/indexes.js
var IndexBuilderOn = class {
  static {
    __name(this, "IndexBuilderOn");
  }
  constructor(name, unique) {
    this.name = name;
    this.unique = unique;
  }
  static [entityKind] = "SQLiteIndexBuilderOn";
  on(...columns) {
    return new IndexBuilder(this.name, columns, this.unique);
  }
};
var IndexBuilder = class {
  static {
    __name(this, "IndexBuilder");
  }
  static [entityKind] = "SQLiteIndexBuilder";
  /** @internal */
  config;
  constructor(name, columns, unique) {
    this.config = {
      name,
      columns,
      unique,
      where: void 0
    };
  }
  /**
   * Condition for partial index.
   */
  where(condition) {
    this.config.where = condition;
    return this;
  }
  /** @internal */
  build(table) {
    return new Index(this.config, table);
  }
};
var Index = class {
  static {
    __name(this, "Index");
  }
  static [entityKind] = "SQLiteIndex";
  config;
  constructor(config, table) {
    this.config = { ...config, table };
  }
};
function index(name) {
  return new IndexBuilderOn(name, false);
}
__name(index, "index");
function uniqueIndex(name) {
  return new IndexBuilderOn(name, true);
}
__name(uniqueIndex, "uniqueIndex");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/primary-keys.js
function primaryKey(...config) {
  if (config[0].columns) {
    return new PrimaryKeyBuilder2(config[0].columns, config[0].name);
  }
  return new PrimaryKeyBuilder2(config);
}
__name(primaryKey, "primaryKey");
var PrimaryKeyBuilder2 = class {
  static {
    __name(this, "PrimaryKeyBuilder");
  }
  static [entityKind] = "SQLitePrimaryKeyBuilder";
  /** @internal */
  columns;
  /** @internal */
  name;
  constructor(columns, name) {
    this.columns = columns;
    this.name = name;
  }
  /** @internal */
  build(table) {
    return new PrimaryKey2(table, this.columns, this.name);
  }
};
var PrimaryKey2 = class {
  static {
    __name(this, "PrimaryKey");
  }
  constructor(table, columns, name) {
    this.table = table;
    this.columns = columns;
    this.name = name;
  }
  static [entityKind] = "SQLitePrimaryKey";
  columns;
  name;
  getName() {
    return this.name ?? `${this.table[SQLiteTable.Symbol.Name]}_${this.columns.map((column) => column.name).join("_")}_pk`;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/utils.js
function extractUsedTable(table) {
  if (is(table, SQLiteTable)) {
    return [`${table[Table.Symbol.BaseName]}`];
  }
  if (is(table, Subquery)) {
    return table._.usedTables ?? [];
  }
  if (is(table, SQL)) {
    return table.usedTables ?? [];
  }
  return [];
}
__name(extractUsedTable, "extractUsedTable");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/delete.js
var SQLiteDeleteBase = class extends QueryPromise {
  static {
    __name(this, "SQLiteDeleteBase");
  }
  constructor(table, session, dialect, withList) {
    super();
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.config = { table, withList };
  }
  static [entityKind] = "SQLiteDelete";
  /** @internal */
  config;
  /**
   * Adds a `where` clause to the query.
   *
   * Calling this method will delete only those rows that fulfill a specified condition.
   *
   * See docs: {@link https://orm.drizzle.team/docs/delete}
   *
   * @param where the `where` clause.
   *
   * @example
   * You can use conditional operators and `sql function` to filter the rows to be deleted.
   *
   * ```ts
   * // Delete all cars with green color
   * db.delete(cars).where(eq(cars.color, 'green'));
   * // or
   * db.delete(cars).where(sql`${cars.color} = 'green'`)
   * ```
   *
   * You can logically combine conditional operators with `and()` and `or()` operators:
   *
   * ```ts
   * // Delete all BMW cars with a green color
   * db.delete(cars).where(and(eq(cars.color, 'green'), eq(cars.brand, 'BMW')));
   *
   * // Delete all cars with the green or blue color
   * db.delete(cars).where(or(eq(cars.color, 'green'), eq(cars.color, 'blue')));
   * ```
   */
  where(where) {
    this.config.where = where;
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](
        new Proxy(
          this.config.table[Table.Symbol.Columns],
          new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })
        )
      );
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      this.config.orderBy = orderByArray;
    } else {
      const orderByArray = columns;
      this.config.orderBy = orderByArray;
    }
    return this;
  }
  limit(limit) {
    this.config.limit = limit;
    return this;
  }
  returning(fields = this.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  /** @internal */
  getSQL() {
    return this.dialect.buildDeleteQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  /** @internal */
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](
      this.dialect.sqlToQuery(this.getSQL()),
      this.config.returning,
      this.config.returning ? "all" : "run",
      true,
      void 0,
      {
        type: "delete",
        tables: extractUsedTable(this.config.table)
      }
    );
  }
  prepare() {
    return this._prepare(false);
  }
  run = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().run(placeholderValues);
  }, "run");
  all = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().all(placeholderValues);
  }, "all");
  get = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().get(placeholderValues);
  }, "get");
  values = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().values(placeholderValues);
  }, "values");
  async execute(placeholderValues) {
    return this._prepare().execute(placeholderValues);
  }
  $dynamic() {
    return this;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/casing.js
function toSnakeCase(input) {
  const words = input.replace(/['\u2019]/g, "").match(/[\da-z]+|[A-Z]+(?![a-z])|[A-Z][\da-z]+/g) ?? [];
  return words.map((word) => word.toLowerCase()).join("_");
}
__name(toSnakeCase, "toSnakeCase");
function toCamelCase(input) {
  const words = input.replace(/['\u2019]/g, "").match(/[\da-z]+|[A-Z]+(?![a-z])|[A-Z][\da-z]+/g) ?? [];
  return words.reduce((acc, word, i) => {
    const formattedWord = i === 0 ? word.toLowerCase() : `${word[0].toUpperCase()}${word.slice(1)}`;
    return acc + formattedWord;
  }, "");
}
__name(toCamelCase, "toCamelCase");
function noopCase(input) {
  return input;
}
__name(noopCase, "noopCase");
var CasingCache = class {
  static {
    __name(this, "CasingCache");
  }
  static [entityKind] = "CasingCache";
  /** @internal */
  cache = {};
  cachedTables = {};
  convert;
  constructor(casing) {
    this.convert = casing === "snake_case" ? toSnakeCase : casing === "camelCase" ? toCamelCase : noopCase;
  }
  getColumnCasing(column) {
    if (!column.keyAsName) return column.name;
    const schema = column.table[Table.Symbol.Schema] ?? "public";
    const tableName = column.table[Table.Symbol.OriginalName];
    const key = `${schema}.${tableName}.${column.name}`;
    if (!this.cache[key]) {
      this.cacheTable(column.table);
    }
    return this.cache[key];
  }
  cacheTable(table) {
    const schema = table[Table.Symbol.Schema] ?? "public";
    const tableName = table[Table.Symbol.OriginalName];
    const tableKey = `${schema}.${tableName}`;
    if (!this.cachedTables[tableKey]) {
      for (const column of Object.values(table[Table.Symbol.Columns])) {
        const columnKey = `${tableKey}.${column.name}`;
        this.cache[columnKey] = this.convert(column.name);
      }
      this.cachedTables[tableKey] = true;
    }
  }
  clearCache() {
    this.cache = {};
    this.cachedTables = {};
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/errors.js
var DrizzleError = class extends Error {
  static {
    __name(this, "DrizzleError");
  }
  static [entityKind] = "DrizzleError";
  constructor({ message, cause }) {
    super(message);
    this.name = "DrizzleError";
    this.cause = cause;
  }
};
var DrizzleQueryError = class _DrizzleQueryError extends Error {
  static {
    __name(this, "DrizzleQueryError");
  }
  constructor(query, params, cause) {
    super(`Failed query: ${query}
params: ${params}`);
    this.query = query;
    this.params = params;
    this.cause = cause;
    Error.captureStackTrace(this, _DrizzleQueryError);
    if (cause) this.cause = cause;
  }
};
var TransactionRollbackError = class extends DrizzleError {
  static {
    __name(this, "TransactionRollbackError");
  }
  static [entityKind] = "TransactionRollbackError";
  constructor() {
    super({ message: "Rollback" });
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/view-base.js
var SQLiteViewBase = class extends View {
  static {
    __name(this, "SQLiteViewBase");
  }
  static [entityKind] = "SQLiteViewBase";
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/dialect.js
var SQLiteDialect = class {
  static {
    __name(this, "SQLiteDialect");
  }
  static [entityKind] = "SQLiteDialect";
  /** @internal */
  casing;
  constructor(config) {
    this.casing = new CasingCache(config?.casing);
  }
  escapeName(name) {
    return `"${name.replace(/"/g, '""')}"`;
  }
  escapeParam(_num) {
    return "?";
  }
  escapeString(str2) {
    return `'${str2.replace(/'/g, "''")}'`;
  }
  buildWithCTE(queries) {
    if (!queries?.length) return void 0;
    const withSqlChunks = [sql`with `];
    for (const [i, w] of queries.entries()) {
      withSqlChunks.push(sql`${sql.identifier(w._.alias)} as (${w._.sql})`);
      if (i < queries.length - 1) {
        withSqlChunks.push(sql`, `);
      }
    }
    withSqlChunks.push(sql` `);
    return sql.join(withSqlChunks);
  }
  buildDeleteQuery({
    table,
    where,
    returning,
    withList,
    limit,
    orderBy
  }) {
    const withSql = this.buildWithCTE(withList);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : void 0;
    const whereSql = where ? sql` where ${where}` : void 0;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    return sql`${withSql}delete from ${table}${whereSql}${returningSql}${orderBySql}${limitSql}`;
  }
  buildUpdateSet(table, set) {
    const tableColumns = table[Table.Symbol.Columns];
    const columnNames = Object.keys(tableColumns).filter(
      (colName) => set[colName] !== void 0 || tableColumns[colName]?.onUpdateFn !== void 0
    );
    const setSize = columnNames.length;
    return sql.join(
      columnNames.flatMap((colName, i) => {
        const col = tableColumns[colName];
        const onUpdateFnResult = col.onUpdateFn?.();
        const value = set[colName] ?? (is(onUpdateFnResult, SQL) ? onUpdateFnResult : sql.param(onUpdateFnResult, col));
        const res = sql`${sql.identifier(this.casing.getColumnCasing(col))} = ${value}`;
        if (i < setSize - 1) {
          return [res, sql.raw(", ")];
        }
        return [res];
      })
    );
  }
  buildUpdateQuery({
    table,
    set,
    where,
    returning,
    withList,
    joins,
    from,
    limit,
    orderBy
  }) {
    const withSql = this.buildWithCTE(withList);
    const setSql = this.buildUpdateSet(table, set);
    const fromSql = from && sql.join([sql.raw(" from "), this.buildFromTable(from)]);
    const joinsSql = this.buildJoins(joins);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : void 0;
    const whereSql = where ? sql` where ${where}` : void 0;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    return sql`${withSql}update ${table} set ${setSql}${fromSql}${joinsSql}${whereSql}${returningSql}${orderBySql}${limitSql}`;
  }
  /**
   * Builds selection SQL with provided fields/expressions
   *
   * Examples:
   *
   * `select <selection> from`
   *
   * `insert ... returning <selection>`
   *
   * If `isSingleTable` is true, then columns won't be prefixed with table name
   */
  buildSelection(fields, { isSingleTable = false } = {}) {
    const columnsLen = fields.length;
    const chunks = fields.flatMap(({ field }, i) => {
      const chunk3 = [];
      if (is(field, SQL.Aliased) && field.isSelectionField) {
        chunk3.push(sql.identifier(field.fieldAlias));
      } else if (is(field, SQL.Aliased) || is(field, SQL)) {
        const query = is(field, SQL.Aliased) ? field.sql : field;
        if (isSingleTable) {
          chunk3.push(
            new SQL(
              query.queryChunks.map((c) => {
                if (is(c, Column)) {
                  return sql.identifier(this.casing.getColumnCasing(c));
                }
                return c;
              })
            )
          );
        } else {
          chunk3.push(query);
        }
        if (is(field, SQL.Aliased)) {
          chunk3.push(sql` as ${sql.identifier(field.fieldAlias)}`);
        }
      } else if (is(field, Column)) {
        const tableName = field.table[Table.Symbol.Name];
        if (field.columnType === "SQLiteNumericBigInt") {
          if (isSingleTable) {
            chunk3.push(
              sql`cast(${sql.identifier(this.casing.getColumnCasing(field))} as text)`
            );
          } else {
            chunk3.push(
              sql`cast(${sql.identifier(tableName)}.${sql.identifier(this.casing.getColumnCasing(field))} as text)`
            );
          }
        } else {
          if (isSingleTable) {
            chunk3.push(sql.identifier(this.casing.getColumnCasing(field)));
          } else {
            chunk3.push(
              sql`${sql.identifier(tableName)}.${sql.identifier(this.casing.getColumnCasing(field))}`
            );
          }
        }
      } else if (is(field, Subquery)) {
        const entries = Object.entries(field._.selectedFields);
        if (entries.length === 1) {
          const entry = entries[0][1];
          const fieldDecoder = is(entry, SQL) ? entry.decoder : is(entry, Column) ? { mapFromDriverValue: /* @__PURE__ */ __name((v) => entry.mapFromDriverValue(v), "mapFromDriverValue") } : entry.sql.decoder;
          if (fieldDecoder) field._.sql.decoder = fieldDecoder;
        }
        chunk3.push(field);
      }
      if (i < columnsLen - 1) {
        chunk3.push(sql`, `);
      }
      return chunk3;
    });
    return sql.join(chunks);
  }
  buildJoins(joins) {
    if (!joins || joins.length === 0) {
      return void 0;
    }
    const joinsArray = [];
    if (joins) {
      for (const [index2, joinMeta] of joins.entries()) {
        if (index2 === 0) {
          joinsArray.push(sql` `);
        }
        const table = joinMeta.table;
        const onSql = joinMeta.on ? sql` on ${joinMeta.on}` : void 0;
        if (is(table, SQLiteTable)) {
          const tableName = table[SQLiteTable.Symbol.Name];
          const tableSchema = table[SQLiteTable.Symbol.Schema];
          const origTableName = table[SQLiteTable.Symbol.OriginalName];
          const alias = tableName === origTableName ? void 0 : joinMeta.alias;
          joinsArray.push(
            sql`${sql.raw(joinMeta.joinType)} join ${tableSchema ? sql`${sql.identifier(tableSchema)}.` : void 0}${sql.identifier(
              origTableName
            )}${alias && sql` ${sql.identifier(alias)}`}${onSql}`
          );
        } else {
          joinsArray.push(
            sql`${sql.raw(joinMeta.joinType)} join ${table}${onSql}`
          );
        }
        if (index2 < joins.length - 1) {
          joinsArray.push(sql` `);
        }
      }
    }
    return sql.join(joinsArray);
  }
  buildLimit(limit) {
    return typeof limit === "object" || typeof limit === "number" && limit >= 0 ? sql` limit ${limit}` : void 0;
  }
  buildOrderBy(orderBy) {
    const orderByList = [];
    if (orderBy) {
      for (const [index2, orderByValue] of orderBy.entries()) {
        orderByList.push(orderByValue);
        if (index2 < orderBy.length - 1) {
          orderByList.push(sql`, `);
        }
      }
    }
    return orderByList.length > 0 ? sql` order by ${sql.join(orderByList)}` : void 0;
  }
  buildFromTable(table) {
    if (is(table, Table) && table[Table.Symbol.IsAlias]) {
      return sql`${sql`${sql.identifier(table[Table.Symbol.Schema] ?? "")}.`.if(table[Table.Symbol.Schema])}${sql.identifier(
        table[Table.Symbol.OriginalName]
      )} ${sql.identifier(table[Table.Symbol.Name])}`;
    }
    return table;
  }
  buildSelectQuery({
    withList,
    fields,
    fieldsFlat,
    where,
    having,
    table,
    joins,
    orderBy,
    groupBy,
    limit,
    offset,
    distinct,
    setOperators
  }) {
    const fieldsList = fieldsFlat ?? orderSelectedFields(fields);
    for (const f of fieldsList) {
      if (is(f.field, Column) && getTableName(f.field.table) !== (is(table, Subquery) ? table._.alias : is(table, SQLiteViewBase) ? table[ViewBaseConfig].name : is(table, SQL) ? void 0 : getTableName(table)) && !((table2) => joins?.some(
        ({ alias }) => alias === (table2[Table.Symbol.IsAlias] ? getTableName(table2) : table2[Table.Symbol.BaseName])
      ))(f.field.table)) {
        const tableName = getTableName(f.field.table);
        throw new Error(
          `Your "${f.path.join(
            "->"
          )}" field references a column "${tableName}"."${f.field.name}", but the table "${tableName}" is not part of the query! Did you forget to join it?`
        );
      }
    }
    const isSingleTable = !joins || joins.length === 0;
    const withSql = this.buildWithCTE(withList);
    const distinctSql = distinct ? sql` distinct` : void 0;
    const selection = this.buildSelection(fieldsList, { isSingleTable });
    const tableSql = this.buildFromTable(table);
    const joinsSql = this.buildJoins(joins);
    const whereSql = where ? sql` where ${where}` : void 0;
    const havingSql = having ? sql` having ${having}` : void 0;
    const groupByList = [];
    if (groupBy) {
      for (const [index2, groupByValue] of groupBy.entries()) {
        groupByList.push(groupByValue);
        if (index2 < groupBy.length - 1) {
          groupByList.push(sql`, `);
        }
      }
    }
    const groupBySql = groupByList.length > 0 ? sql` group by ${sql.join(groupByList)}` : void 0;
    const orderBySql = this.buildOrderBy(orderBy);
    const limitSql = this.buildLimit(limit);
    const offsetSql = offset ? sql` offset ${offset}` : void 0;
    const finalQuery = sql`${withSql}select${distinctSql} ${selection} from ${tableSql}${joinsSql}${whereSql}${groupBySql}${havingSql}${orderBySql}${limitSql}${offsetSql}`;
    if (setOperators.length > 0) {
      return this.buildSetOperations(finalQuery, setOperators);
    }
    return finalQuery;
  }
  buildSetOperations(leftSelect, setOperators) {
    const [setOperator, ...rest] = setOperators;
    if (!setOperator) {
      throw new Error("Cannot pass undefined values to any set operator");
    }
    if (rest.length === 0) {
      return this.buildSetOperationQuery({ leftSelect, setOperator });
    }
    return this.buildSetOperations(
      this.buildSetOperationQuery({ leftSelect, setOperator }),
      rest
    );
  }
  buildSetOperationQuery({
    leftSelect,
    setOperator: { type, isAll, rightSelect, limit, orderBy, offset }
  }) {
    const leftChunk = sql`${leftSelect.getSQL()} `;
    const rightChunk = sql`${rightSelect.getSQL()}`;
    let orderBySql;
    if (orderBy && orderBy.length > 0) {
      const orderByValues = [];
      for (const singleOrderBy of orderBy) {
        if (is(singleOrderBy, SQLiteColumn)) {
          orderByValues.push(sql.identifier(singleOrderBy.name));
        } else if (is(singleOrderBy, SQL)) {
          for (let i = 0; i < singleOrderBy.queryChunks.length; i++) {
            const chunk3 = singleOrderBy.queryChunks[i];
            if (is(chunk3, SQLiteColumn)) {
              singleOrderBy.queryChunks[i] = sql.identifier(
                this.casing.getColumnCasing(chunk3)
              );
            }
          }
          orderByValues.push(sql`${singleOrderBy}`);
        } else {
          orderByValues.push(sql`${singleOrderBy}`);
        }
      }
      orderBySql = sql` order by ${sql.join(orderByValues, sql`, `)}`;
    }
    const limitSql = typeof limit === "object" || typeof limit === "number" && limit >= 0 ? sql` limit ${limit}` : void 0;
    const operatorChunk = sql.raw(`${type} ${isAll ? "all " : ""}`);
    const offsetSql = offset ? sql` offset ${offset}` : void 0;
    return sql`${leftChunk}${operatorChunk}${rightChunk}${orderBySql}${limitSql}${offsetSql}`;
  }
  buildInsertQuery({
    table,
    values: valuesOrSelect,
    onConflict,
    returning,
    withList,
    select
  }) {
    const valuesSqlList = [];
    const columns = table[Table.Symbol.Columns];
    const colEntries = Object.entries(columns).filter(
      ([_, col]) => !col.shouldDisableInsert()
    );
    const insertOrder = colEntries.map(([, column]) => sql.identifier(this.casing.getColumnCasing(column)));
    if (select) {
      const select2 = valuesOrSelect;
      if (is(select2, SQL)) {
        valuesSqlList.push(select2);
      } else {
        valuesSqlList.push(select2.getSQL());
      }
    } else {
      const values = valuesOrSelect;
      valuesSqlList.push(sql.raw("values "));
      for (const [valueIndex, value] of values.entries()) {
        const valueList = [];
        for (const [fieldName, col] of colEntries) {
          const colValue = value[fieldName];
          if (colValue === void 0 || is(colValue, Param) && colValue.value === void 0) {
            let defaultValue;
            if (col.default !== null && col.default !== void 0) {
              defaultValue = is(col.default, SQL) ? col.default : sql.param(col.default, col);
            } else if (col.defaultFn !== void 0) {
              const defaultFnResult = col.defaultFn();
              defaultValue = is(defaultFnResult, SQL) ? defaultFnResult : sql.param(defaultFnResult, col);
            } else if (!col.default && col.onUpdateFn !== void 0) {
              const onUpdateFnResult = col.onUpdateFn();
              defaultValue = is(onUpdateFnResult, SQL) ? onUpdateFnResult : sql.param(onUpdateFnResult, col);
            } else {
              defaultValue = sql`null`;
            }
            valueList.push(defaultValue);
          } else {
            valueList.push(colValue);
          }
        }
        valuesSqlList.push(valueList);
        if (valueIndex < values.length - 1) {
          valuesSqlList.push(sql`, `);
        }
      }
    }
    const withSql = this.buildWithCTE(withList);
    const valuesSql = sql.join(valuesSqlList);
    const returningSql = returning ? sql` returning ${this.buildSelection(returning, { isSingleTable: true })}` : void 0;
    const onConflictSql = onConflict?.length ? sql.join(onConflict) : void 0;
    return sql`${withSql}insert into ${table} ${insertOrder} ${valuesSql}${onConflictSql}${returningSql}`;
  }
  sqlToQuery(sql2, invokeSource) {
    return sql2.toQuery({
      casing: this.casing,
      escapeName: this.escapeName,
      escapeParam: this.escapeParam,
      escapeString: this.escapeString,
      invokeSource
    });
  }
  buildRelationalQuery({
    fullSchema,
    schema,
    tableNamesMap,
    table,
    tableConfig,
    queryConfig: config,
    tableAlias,
    nestedQueryRelation,
    joinOn
  }) {
    let selection = [];
    let limit, offset, orderBy = [], where;
    const joins = [];
    if (config === true) {
      const selectionEntries = Object.entries(tableConfig.columns);
      selection = selectionEntries.map(([key, value]) => ({
        dbKey: value.name,
        tsKey: key,
        field: aliasedTableColumn(value, tableAlias),
        relationTableTsKey: void 0,
        isJson: false,
        selection: []
      }));
    } else {
      const aliasedColumns = Object.fromEntries(
        Object.entries(tableConfig.columns).map(([key, value]) => [
          key,
          aliasedTableColumn(value, tableAlias)
        ])
      );
      if (config.where) {
        const whereSql = typeof config.where === "function" ? config.where(aliasedColumns, getOperators()) : config.where;
        where = whereSql && mapColumnsInSQLToAlias(whereSql, tableAlias);
      }
      const fieldsSelection = [];
      let selectedColumns = [];
      if (config.columns) {
        let isIncludeMode = false;
        for (const [field, value] of Object.entries(config.columns)) {
          if (value === void 0) {
            continue;
          }
          if (field in tableConfig.columns) {
            if (!isIncludeMode && value === true) {
              isIncludeMode = true;
            }
            selectedColumns.push(field);
          }
        }
        if (selectedColumns.length > 0) {
          selectedColumns = isIncludeMode ? selectedColumns.filter((c) => config.columns?.[c] === true) : Object.keys(tableConfig.columns).filter(
            (key) => !selectedColumns.includes(key)
          );
        }
      } else {
        selectedColumns = Object.keys(tableConfig.columns);
      }
      for (const field of selectedColumns) {
        const column = tableConfig.columns[field];
        fieldsSelection.push({ tsKey: field, value: column });
      }
      let selectedRelations = [];
      if (config.with) {
        selectedRelations = Object.entries(config.with).filter(
          (entry) => !!entry[1]
        ).map(([tsKey, queryConfig]) => ({
          tsKey,
          queryConfig,
          relation: tableConfig.relations[tsKey]
        }));
      }
      let extras;
      if (config.extras) {
        extras = typeof config.extras === "function" ? config.extras(aliasedColumns, { sql }) : config.extras;
        for (const [tsKey, value] of Object.entries(extras)) {
          fieldsSelection.push({
            tsKey,
            value: mapColumnsInAliasedSQLToAlias(value, tableAlias)
          });
        }
      }
      for (const { tsKey, value } of fieldsSelection) {
        selection.push({
          dbKey: is(value, SQL.Aliased) ? value.fieldAlias : tableConfig.columns[tsKey].name,
          tsKey,
          field: is(value, Column) ? aliasedTableColumn(value, tableAlias) : value,
          relationTableTsKey: void 0,
          isJson: false,
          selection: []
        });
      }
      let orderByOrig = typeof config.orderBy === "function" ? config.orderBy(aliasedColumns, getOrderByOperators()) : config.orderBy ?? [];
      if (!Array.isArray(orderByOrig)) {
        orderByOrig = [orderByOrig];
      }
      orderBy = orderByOrig.map((orderByValue) => {
        if (is(orderByValue, Column)) {
          return aliasedTableColumn(orderByValue, tableAlias);
        }
        return mapColumnsInSQLToAlias(orderByValue, tableAlias);
      });
      limit = config.limit;
      offset = config.offset;
      for (const {
        tsKey: selectedRelationTsKey,
        queryConfig: selectedRelationConfigValue,
        relation
      } of selectedRelations) {
        const normalizedRelation = normalizeRelation(
          schema,
          tableNamesMap,
          relation
        );
        const relationTableName = getTableUniqueName(relation.referencedTable);
        const relationTableTsName = tableNamesMap[relationTableName];
        const relationTableAlias = `${tableAlias}_${selectedRelationTsKey}`;
        const joinOn2 = and(
          ...normalizedRelation.fields.map(
            (field2, i) => eq(
              aliasedTableColumn(
                normalizedRelation.references[i],
                relationTableAlias
              ),
              aliasedTableColumn(field2, tableAlias)
            )
          )
        );
        const builtRelation = this.buildRelationalQuery({
          fullSchema,
          schema,
          tableNamesMap,
          table: fullSchema[relationTableTsName],
          tableConfig: schema[relationTableTsName],
          queryConfig: is(relation, One) ? selectedRelationConfigValue === true ? { limit: 1 } : { ...selectedRelationConfigValue, limit: 1 } : selectedRelationConfigValue,
          tableAlias: relationTableAlias,
          joinOn: joinOn2,
          nestedQueryRelation: relation
        });
        const field = sql`(${builtRelation.sql})`.as(selectedRelationTsKey);
        selection.push({
          dbKey: selectedRelationTsKey,
          tsKey: selectedRelationTsKey,
          field,
          relationTableTsKey: relationTableTsName,
          isJson: true,
          selection: builtRelation.selection
        });
      }
    }
    if (selection.length === 0) {
      throw new DrizzleError({
        message: `No fields selected for table "${tableConfig.tsName}" ("${tableAlias}"). You need to have at least one item in "columns", "with" or "extras". If you need to select all columns, omit the "columns" key or set it to undefined.`
      });
    }
    let result;
    where = and(joinOn, where);
    if (nestedQueryRelation) {
      let field = sql`json_array(${sql.join(
        selection.map(
          ({ field: field2 }) => is(field2, SQLiteColumn) ? sql.identifier(this.casing.getColumnCasing(field2)) : is(field2, SQL.Aliased) ? field2.sql : field2
        ),
        sql`, `
      )})`;
      if (is(nestedQueryRelation, Many)) {
        field = sql`coalesce(json_group_array(${field}), json_array())`;
      }
      const nestedSelection = [
        {
          dbKey: "data",
          tsKey: "data",
          field: field.as("data"),
          isJson: true,
          relationTableTsKey: tableConfig.tsName,
          selection
        }
      ];
      const needsSubquery = limit !== void 0 || offset !== void 0 || orderBy.length > 0;
      if (needsSubquery) {
        result = this.buildSelectQuery({
          table: aliasedTable(table, tableAlias),
          fields: {},
          fieldsFlat: [
            {
              path: [],
              field: sql.raw("*")
            }
          ],
          where,
          limit,
          offset,
          orderBy,
          setOperators: []
        });
        where = void 0;
        limit = void 0;
        offset = void 0;
        orderBy = void 0;
      } else {
        result = aliasedTable(table, tableAlias);
      }
      result = this.buildSelectQuery({
        table: is(result, SQLiteTable) ? result : new Subquery(result, {}, tableAlias),
        fields: {},
        fieldsFlat: nestedSelection.map(({ field: field2 }) => ({
          path: [],
          field: is(field2, Column) ? aliasedTableColumn(field2, tableAlias) : field2
        })),
        joins,
        where,
        limit,
        offset,
        orderBy,
        setOperators: []
      });
    } else {
      result = this.buildSelectQuery({
        table: aliasedTable(table, tableAlias),
        fields: {},
        fieldsFlat: selection.map(({ field }) => ({
          path: [],
          field: is(field, Column) ? aliasedTableColumn(field, tableAlias) : field
        })),
        joins,
        where,
        limit,
        offset,
        orderBy,
        setOperators: []
      });
    }
    return {
      tableTsKey: tableConfig.tsName,
      sql: result,
      selection
    };
  }
};
var SQLiteSyncDialect = class extends SQLiteDialect {
  static {
    __name(this, "SQLiteSyncDialect");
  }
  static [entityKind] = "SQLiteSyncDialect";
  migrate(migrations, session, config) {
    const migrationsTable = config === void 0 ? "__drizzle_migrations" : typeof config === "string" ? "__drizzle_migrations" : config.migrationsTable ?? "__drizzle_migrations";
    const migrationTableCreate = sql`
			CREATE TABLE IF NOT EXISTS ${sql.identifier(migrationsTable)} (
				id SERIAL PRIMARY KEY,
				hash text NOT NULL,
				created_at numeric
			)
		`;
    session.run(migrationTableCreate);
    const dbMigrations = session.values(
      sql`SELECT id, hash, created_at FROM ${sql.identifier(migrationsTable)} ORDER BY created_at DESC LIMIT 1`
    );
    const lastDbMigration = dbMigrations[0] ?? void 0;
    session.run(sql`BEGIN`);
    try {
      for (const migration of migrations) {
        if (!lastDbMigration || Number(lastDbMigration[2]) < migration.folderMillis) {
          for (const stmt of migration.sql) {
            session.run(sql.raw(stmt));
          }
          session.run(
            sql`INSERT INTO ${sql.identifier(
              migrationsTable
            )} ("hash", "created_at") VALUES(${migration.hash}, ${migration.folderMillis})`
          );
        }
      }
      session.run(sql`COMMIT`);
    } catch (e) {
      session.run(sql`ROLLBACK`);
      throw e;
    }
  }
};
var SQLiteAsyncDialect = class extends SQLiteDialect {
  static {
    __name(this, "SQLiteAsyncDialect");
  }
  static [entityKind] = "SQLiteAsyncDialect";
  async migrate(migrations, session, config) {
    const migrationsTable = config === void 0 ? "__drizzle_migrations" : typeof config === "string" ? "__drizzle_migrations" : config.migrationsTable ?? "__drizzle_migrations";
    const migrationTableCreate = sql`
			CREATE TABLE IF NOT EXISTS ${sql.identifier(migrationsTable)} (
				id SERIAL PRIMARY KEY,
				hash text NOT NULL,
				created_at numeric
			)
		`;
    await session.run(migrationTableCreate);
    const dbMigrations = await session.values(
      sql`SELECT id, hash, created_at FROM ${sql.identifier(migrationsTable)} ORDER BY created_at DESC LIMIT 1`
    );
    const lastDbMigration = dbMigrations[0] ?? void 0;
    await session.transaction(async (tx) => {
      for (const migration of migrations) {
        if (!lastDbMigration || Number(lastDbMigration[2]) < migration.folderMillis) {
          for (const stmt of migration.sql) {
            await tx.run(sql.raw(stmt));
          }
          await tx.run(
            sql`INSERT INTO ${sql.identifier(
              migrationsTable
            )} ("hash", "created_at") VALUES(${migration.hash}, ${migration.folderMillis})`
          );
        }
      }
    });
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/query-builders/query-builder.js
var TypedQueryBuilder = class {
  static {
    __name(this, "TypedQueryBuilder");
  }
  static [entityKind] = "TypedQueryBuilder";
  /** @internal */
  getSelectedFields() {
    return this._.selectedFields;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/select.js
var SQLiteSelectBuilder = class {
  static {
    __name(this, "SQLiteSelectBuilder");
  }
  static [entityKind] = "SQLiteSelectBuilder";
  fields;
  session;
  dialect;
  withList;
  distinct;
  constructor(config) {
    this.fields = config.fields;
    this.session = config.session;
    this.dialect = config.dialect;
    this.withList = config.withList;
    this.distinct = config.distinct;
  }
  from(source) {
    const isPartialSelect = !!this.fields;
    let fields;
    if (this.fields) {
      fields = this.fields;
    } else if (is(source, Subquery)) {
      fields = Object.fromEntries(
        Object.keys(source._.selectedFields).map((key) => [key, source[key]])
      );
    } else if (is(source, SQLiteViewBase)) {
      fields = source[ViewBaseConfig].selectedFields;
    } else if (is(source, SQL)) {
      fields = {};
    } else {
      fields = getTableColumns(source);
    }
    return new SQLiteSelectBase({
      table: source,
      fields,
      isPartialSelect,
      session: this.session,
      dialect: this.dialect,
      withList: this.withList,
      distinct: this.distinct
    });
  }
};
var SQLiteSelectQueryBuilderBase = class extends TypedQueryBuilder {
  static {
    __name(this, "SQLiteSelectQueryBuilderBase");
  }
  static [entityKind] = "SQLiteSelectQueryBuilder";
  _;
  /** @internal */
  config;
  joinsNotNullableMap;
  tableName;
  isPartialSelect;
  session;
  dialect;
  cacheConfig = void 0;
  usedTables = /* @__PURE__ */ new Set();
  constructor({ table, fields, isPartialSelect, session, dialect, withList, distinct }) {
    super();
    this.config = {
      withList,
      table,
      fields: { ...fields },
      distinct,
      setOperators: []
    };
    this.isPartialSelect = isPartialSelect;
    this.session = session;
    this.dialect = dialect;
    this._ = {
      selectedFields: fields,
      config: this.config
    };
    this.tableName = getTableLikeName(table);
    this.joinsNotNullableMap = typeof this.tableName === "string" ? { [this.tableName]: true } : {};
    for (const item of extractUsedTable(table)) this.usedTables.add(item);
  }
  /** @internal */
  getUsedTables() {
    return [...this.usedTables];
  }
  createJoin(joinType) {
    return (table, on) => {
      const baseTableName = this.tableName;
      const tableName = getTableLikeName(table);
      for (const item of extractUsedTable(table)) this.usedTables.add(item);
      if (typeof tableName === "string" && this.config.joins?.some((join) => join.alias === tableName)) {
        throw new Error(`Alias "${tableName}" is already used in this query`);
      }
      if (!this.isPartialSelect) {
        if (Object.keys(this.joinsNotNullableMap).length === 1 && typeof baseTableName === "string") {
          this.config.fields = {
            [baseTableName]: this.config.fields
          };
        }
        if (typeof tableName === "string" && !is(table, SQL)) {
          const selection = is(table, Subquery) ? table._.selectedFields : is(table, View) ? table[ViewBaseConfig].selectedFields : table[Table.Symbol.Columns];
          this.config.fields[tableName] = selection;
        }
      }
      if (typeof on === "function") {
        on = on(
          new Proxy(
            this.config.fields,
            new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })
          )
        );
      }
      if (!this.config.joins) {
        this.config.joins = [];
      }
      this.config.joins.push({ on, table, joinType, alias: tableName });
      if (typeof tableName === "string") {
        switch (joinType) {
          case "left": {
            this.joinsNotNullableMap[tableName] = false;
            break;
          }
          case "right": {
            this.joinsNotNullableMap = Object.fromEntries(
              Object.entries(this.joinsNotNullableMap).map(([key]) => [key, false])
            );
            this.joinsNotNullableMap[tableName] = true;
            break;
          }
          case "cross":
          case "inner": {
            this.joinsNotNullableMap[tableName] = true;
            break;
          }
          case "full": {
            this.joinsNotNullableMap = Object.fromEntries(
              Object.entries(this.joinsNotNullableMap).map(([key]) => [key, false])
            );
            this.joinsNotNullableMap[tableName] = false;
            break;
          }
        }
      }
      return this;
    };
  }
  /**
   * Executes a `left join` operation by adding another table to the current query.
   *
   * Calling this method associates each row of the table with the corresponding row from the joined table, if a match is found. If no matching row exists, it sets all columns of the joined table to null.
   *
   * See docs: {@link https://orm.drizzle.team/docs/joins#left-join}
   *
   * @param table the table to join.
   * @param on the `on` clause.
   *
   * @example
   *
   * ```ts
   * // Select all users and their pets
   * const usersWithPets: { user: User; pets: Pet | null; }[] = await db.select()
   *   .from(users)
   *   .leftJoin(pets, eq(users.id, pets.ownerId))
   *
   * // Select userId and petId
   * const usersIdsAndPetIds: { userId: number; petId: number | null; }[] = await db.select({
   *   userId: users.id,
   *   petId: pets.id,
   * })
   *   .from(users)
   *   .leftJoin(pets, eq(users.id, pets.ownerId))
   * ```
   */
  leftJoin = this.createJoin("left");
  /**
   * Executes a `right join` operation by adding another table to the current query.
   *
   * Calling this method associates each row of the joined table with the corresponding row from the main table, if a match is found. If no matching row exists, it sets all columns of the main table to null.
   *
   * See docs: {@link https://orm.drizzle.team/docs/joins#right-join}
   *
   * @param table the table to join.
   * @param on the `on` clause.
   *
   * @example
   *
   * ```ts
   * // Select all users and their pets
   * const usersWithPets: { user: User | null; pets: Pet; }[] = await db.select()
   *   .from(users)
   *   .rightJoin(pets, eq(users.id, pets.ownerId))
   *
   * // Select userId and petId
   * const usersIdsAndPetIds: { userId: number | null; petId: number; }[] = await db.select({
   *   userId: users.id,
   *   petId: pets.id,
   * })
   *   .from(users)
   *   .rightJoin(pets, eq(users.id, pets.ownerId))
   * ```
   */
  rightJoin = this.createJoin("right");
  /**
   * Executes an `inner join` operation, creating a new table by combining rows from two tables that have matching values.
   *
   * Calling this method retrieves rows that have corresponding entries in both joined tables. Rows without matching entries in either table are excluded, resulting in a table that includes only matching pairs.
   *
   * See docs: {@link https://orm.drizzle.team/docs/joins#inner-join}
   *
   * @param table the table to join.
   * @param on the `on` clause.
   *
   * @example
   *
   * ```ts
   * // Select all users and their pets
   * const usersWithPets: { user: User; pets: Pet; }[] = await db.select()
   *   .from(users)
   *   .innerJoin(pets, eq(users.id, pets.ownerId))
   *
   * // Select userId and petId
   * const usersIdsAndPetIds: { userId: number; petId: number; }[] = await db.select({
   *   userId: users.id,
   *   petId: pets.id,
   * })
   *   .from(users)
   *   .innerJoin(pets, eq(users.id, pets.ownerId))
   * ```
   */
  innerJoin = this.createJoin("inner");
  /**
   * Executes a `full join` operation by combining rows from two tables into a new table.
   *
   * Calling this method retrieves all rows from both main and joined tables, merging rows with matching values and filling in `null` for non-matching columns.
   *
   * See docs: {@link https://orm.drizzle.team/docs/joins#full-join}
   *
   * @param table the table to join.
   * @param on the `on` clause.
   *
   * @example
   *
   * ```ts
   * // Select all users and their pets
   * const usersWithPets: { user: User | null; pets: Pet | null; }[] = await db.select()
   *   .from(users)
   *   .fullJoin(pets, eq(users.id, pets.ownerId))
   *
   * // Select userId and petId
   * const usersIdsAndPetIds: { userId: number | null; petId: number | null; }[] = await db.select({
   *   userId: users.id,
   *   petId: pets.id,
   * })
   *   .from(users)
   *   .fullJoin(pets, eq(users.id, pets.ownerId))
   * ```
   */
  fullJoin = this.createJoin("full");
  /**
   * Executes a `cross join` operation by combining rows from two tables into a new table.
   *
   * Calling this method retrieves all rows from both main and joined tables, merging all rows from each table.
   *
   * See docs: {@link https://orm.drizzle.team/docs/joins#cross-join}
   *
   * @param table the table to join.
   *
   * @example
   *
   * ```ts
   * // Select all users, each user with every pet
   * const usersWithPets: { user: User; pets: Pet; }[] = await db.select()
   *   .from(users)
   *   .crossJoin(pets)
   *
   * // Select userId and petId
   * const usersIdsAndPetIds: { userId: number; petId: number; }[] = await db.select({
   *   userId: users.id,
   *   petId: pets.id,
   * })
   *   .from(users)
   *   .crossJoin(pets)
   * ```
   */
  crossJoin = this.createJoin("cross");
  createSetOperator(type, isAll) {
    return (rightSelection) => {
      const rightSelect = typeof rightSelection === "function" ? rightSelection(getSQLiteSetOperators()) : rightSelection;
      if (!haveSameKeys(this.getSelectedFields(), rightSelect.getSelectedFields())) {
        throw new Error(
          "Set operator error (union / intersect / except): selected fields are not the same or are in a different order"
        );
      }
      this.config.setOperators.push({ type, isAll, rightSelect });
      return this;
    };
  }
  /**
   * Adds `union` set operator to the query.
   *
   * Calling this method will combine the result sets of the `select` statements and remove any duplicate rows that appear across them.
   *
   * See docs: {@link https://orm.drizzle.team/docs/set-operations#union}
   *
   * @example
   *
   * ```ts
   * // Select all unique names from customers and users tables
   * await db.select({ name: users.name })
   *   .from(users)
   *   .union(
   *     db.select({ name: customers.name }).from(customers)
   *   );
   * // or
   * import { union } from 'drizzle-orm/sqlite-core'
   *
   * await union(
   *   db.select({ name: users.name }).from(users),
   *   db.select({ name: customers.name }).from(customers)
   * );
   * ```
   */
  union = this.createSetOperator("union", false);
  /**
   * Adds `union all` set operator to the query.
   *
   * Calling this method will combine the result-set of the `select` statements and keep all duplicate rows that appear across them.
   *
   * See docs: {@link https://orm.drizzle.team/docs/set-operations#union-all}
   *
   * @example
   *
   * ```ts
   * // Select all transaction ids from both online and in-store sales
   * await db.select({ transaction: onlineSales.transactionId })
   *   .from(onlineSales)
   *   .unionAll(
   *     db.select({ transaction: inStoreSales.transactionId }).from(inStoreSales)
   *   );
   * // or
   * import { unionAll } from 'drizzle-orm/sqlite-core'
   *
   * await unionAll(
   *   db.select({ transaction: onlineSales.transactionId }).from(onlineSales),
   *   db.select({ transaction: inStoreSales.transactionId }).from(inStoreSales)
   * );
   * ```
   */
  unionAll = this.createSetOperator("union", true);
  /**
   * Adds `intersect` set operator to the query.
   *
   * Calling this method will retain only the rows that are present in both result sets and eliminate duplicates.
   *
   * See docs: {@link https://orm.drizzle.team/docs/set-operations#intersect}
   *
   * @example
   *
   * ```ts
   * // Select course names that are offered in both departments A and B
   * await db.select({ courseName: depA.courseName })
   *   .from(depA)
   *   .intersect(
   *     db.select({ courseName: depB.courseName }).from(depB)
   *   );
   * // or
   * import { intersect } from 'drizzle-orm/sqlite-core'
   *
   * await intersect(
   *   db.select({ courseName: depA.courseName }).from(depA),
   *   db.select({ courseName: depB.courseName }).from(depB)
   * );
   * ```
   */
  intersect = this.createSetOperator("intersect", false);
  /**
   * Adds `except` set operator to the query.
   *
   * Calling this method will retrieve all unique rows from the left query, except for the rows that are present in the result set of the right query.
   *
   * See docs: {@link https://orm.drizzle.team/docs/set-operations#except}
   *
   * @example
   *
   * ```ts
   * // Select all courses offered in department A but not in department B
   * await db.select({ courseName: depA.courseName })
   *   .from(depA)
   *   .except(
   *     db.select({ courseName: depB.courseName }).from(depB)
   *   );
   * // or
   * import { except } from 'drizzle-orm/sqlite-core'
   *
   * await except(
   *   db.select({ courseName: depA.courseName }).from(depA),
   *   db.select({ courseName: depB.courseName }).from(depB)
   * );
   * ```
   */
  except = this.createSetOperator("except", false);
  /** @internal */
  addSetOperators(setOperators) {
    this.config.setOperators.push(...setOperators);
    return this;
  }
  /**
   * Adds a `where` clause to the query.
   *
   * Calling this method will select only those rows that fulfill a specified condition.
   *
   * See docs: {@link https://orm.drizzle.team/docs/select#filtering}
   *
   * @param where the `where` clause.
   *
   * @example
   * You can use conditional operators and `sql function` to filter the rows to be selected.
   *
   * ```ts
   * // Select all cars with green color
   * await db.select().from(cars).where(eq(cars.color, 'green'));
   * // or
   * await db.select().from(cars).where(sql`${cars.color} = 'green'`)
   * ```
   *
   * You can logically combine conditional operators with `and()` and `or()` operators:
   *
   * ```ts
   * // Select all BMW cars with a green color
   * await db.select().from(cars).where(and(eq(cars.color, 'green'), eq(cars.brand, 'BMW')));
   *
   * // Select all cars with the green or blue color
   * await db.select().from(cars).where(or(eq(cars.color, 'green'), eq(cars.color, 'blue')));
   * ```
   */
  where(where) {
    if (typeof where === "function") {
      where = where(
        new Proxy(
          this.config.fields,
          new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })
        )
      );
    }
    this.config.where = where;
    return this;
  }
  /**
   * Adds a `having` clause to the query.
   *
   * Calling this method will select only those rows that fulfill a specified condition. It is typically used with aggregate functions to filter the aggregated data based on a specified condition.
   *
   * See docs: {@link https://orm.drizzle.team/docs/select#aggregations}
   *
   * @param having the `having` clause.
   *
   * @example
   *
   * ```ts
   * // Select all brands with more than one car
   * await db.select({
   * 	brand: cars.brand,
   * 	count: sql<number>`cast(count(${cars.id}) as int)`,
   * })
   *   .from(cars)
   *   .groupBy(cars.brand)
   *   .having(({ count }) => gt(count, 1));
   * ```
   */
  having(having) {
    if (typeof having === "function") {
      having = having(
        new Proxy(
          this.config.fields,
          new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })
        )
      );
    }
    this.config.having = having;
    return this;
  }
  groupBy(...columns) {
    if (typeof columns[0] === "function") {
      const groupBy = columns[0](
        new Proxy(
          this.config.fields,
          new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })
        )
      );
      this.config.groupBy = Array.isArray(groupBy) ? groupBy : [groupBy];
    } else {
      this.config.groupBy = columns;
    }
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](
        new Proxy(
          this.config.fields,
          new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })
        )
      );
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      if (this.config.setOperators.length > 0) {
        this.config.setOperators.at(-1).orderBy = orderByArray;
      } else {
        this.config.orderBy = orderByArray;
      }
    } else {
      const orderByArray = columns;
      if (this.config.setOperators.length > 0) {
        this.config.setOperators.at(-1).orderBy = orderByArray;
      } else {
        this.config.orderBy = orderByArray;
      }
    }
    return this;
  }
  /**
   * Adds a `limit` clause to the query.
   *
   * Calling this method will set the maximum number of rows that will be returned by this query.
   *
   * See docs: {@link https://orm.drizzle.team/docs/select#limit--offset}
   *
   * @param limit the `limit` clause.
   *
   * @example
   *
   * ```ts
   * // Get the first 10 people from this query.
   * await db.select().from(people).limit(10);
   * ```
   */
  limit(limit) {
    if (this.config.setOperators.length > 0) {
      this.config.setOperators.at(-1).limit = limit;
    } else {
      this.config.limit = limit;
    }
    return this;
  }
  /**
   * Adds an `offset` clause to the query.
   *
   * Calling this method will skip a number of rows when returning results from this query.
   *
   * See docs: {@link https://orm.drizzle.team/docs/select#limit--offset}
   *
   * @param offset the `offset` clause.
   *
   * @example
   *
   * ```ts
   * // Get the 10th-20th people from this query.
   * await db.select().from(people).offset(10).limit(10);
   * ```
   */
  offset(offset) {
    if (this.config.setOperators.length > 0) {
      this.config.setOperators.at(-1).offset = offset;
    } else {
      this.config.offset = offset;
    }
    return this;
  }
  /** @internal */
  getSQL() {
    return this.dialect.buildSelectQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  as(alias) {
    const usedTables = [];
    usedTables.push(...extractUsedTable(this.config.table));
    if (this.config.joins) {
      for (const it of this.config.joins) usedTables.push(...extractUsedTable(it.table));
    }
    return new Proxy(
      new Subquery(this.getSQL(), this.config.fields, alias, false, [...new Set(usedTables)]),
      new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" })
    );
  }
  /** @internal */
  getSelectedFields() {
    return new Proxy(
      this.config.fields,
      new SelectionProxyHandler({ alias: this.tableName, sqlAliasedBehavior: "alias", sqlBehavior: "error" })
    );
  }
  $dynamic() {
    return this;
  }
};
var SQLiteSelectBase = class extends SQLiteSelectQueryBuilderBase {
  static {
    __name(this, "SQLiteSelectBase");
  }
  static [entityKind] = "SQLiteSelect";
  /** @internal */
  _prepare(isOneTimeQuery = true) {
    if (!this.session) {
      throw new Error("Cannot execute a query on a query builder. Please use a database instance instead.");
    }
    const fieldsList = orderSelectedFields(this.config.fields);
    const query = this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](
      this.dialect.sqlToQuery(this.getSQL()),
      fieldsList,
      "all",
      true,
      void 0,
      {
        type: "select",
        tables: [...this.usedTables]
      },
      this.cacheConfig
    );
    query.joinsNotNullableMap = this.joinsNotNullableMap;
    return query;
  }
  $withCache(config) {
    this.cacheConfig = config === void 0 ? { config: {}, enable: true, autoInvalidate: true } : config === false ? { enable: false } : { enable: true, autoInvalidate: true, ...config };
    return this;
  }
  prepare() {
    return this._prepare(false);
  }
  run = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().run(placeholderValues);
  }, "run");
  all = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().all(placeholderValues);
  }, "all");
  get = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().get(placeholderValues);
  }, "get");
  values = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().values(placeholderValues);
  }, "values");
  async execute() {
    return this.all();
  }
};
applyMixins(SQLiteSelectBase, [QueryPromise]);
function createSetOperator(type, isAll) {
  return (leftSelect, rightSelect, ...restSelects) => {
    const setOperators = [rightSelect, ...restSelects].map((select) => ({
      type,
      isAll,
      rightSelect: select
    }));
    for (const setOperator of setOperators) {
      if (!haveSameKeys(leftSelect.getSelectedFields(), setOperator.rightSelect.getSelectedFields())) {
        throw new Error(
          "Set operator error (union / intersect / except): selected fields are not the same or are in a different order"
        );
      }
    }
    return leftSelect.addSetOperators(setOperators);
  };
}
__name(createSetOperator, "createSetOperator");
var getSQLiteSetOperators = /* @__PURE__ */ __name(() => ({
  union,
  unionAll,
  intersect,
  except
}), "getSQLiteSetOperators");
var union = createSetOperator("union", false);
var unionAll = createSetOperator("union", true);
var intersect = createSetOperator("intersect", false);
var except = createSetOperator("except", false);

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/query-builder.js
var QueryBuilder = class {
  static {
    __name(this, "QueryBuilder");
  }
  static [entityKind] = "SQLiteQueryBuilder";
  dialect;
  dialectConfig;
  constructor(dialect) {
    this.dialect = is(dialect, SQLiteDialect) ? dialect : void 0;
    this.dialectConfig = is(dialect, SQLiteDialect) ? void 0 : dialect;
  }
  $with = /* @__PURE__ */ __name((alias, selection) => {
    const queryBuilder = this;
    const as = /* @__PURE__ */ __name((qb) => {
      if (typeof qb === "function") {
        qb = qb(queryBuilder);
      }
      return new Proxy(
        new WithSubquery(
          qb.getSQL(),
          selection ?? ("getSelectedFields" in qb ? qb.getSelectedFields() ?? {} : {}),
          alias,
          true
        ),
        new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" })
      );
    }, "as");
    return { as };
  }, "$with");
  with(...queries) {
    const self = this;
    function select(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? void 0,
        session: void 0,
        dialect: self.getDialect(),
        withList: queries
      });
    }
    __name(select, "select");
    function selectDistinct(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? void 0,
        session: void 0,
        dialect: self.getDialect(),
        withList: queries,
        distinct: true
      });
    }
    __name(selectDistinct, "selectDistinct");
    return { select, selectDistinct };
  }
  select(fields) {
    return new SQLiteSelectBuilder({ fields: fields ?? void 0, session: void 0, dialect: this.getDialect() });
  }
  selectDistinct(fields) {
    return new SQLiteSelectBuilder({
      fields: fields ?? void 0,
      session: void 0,
      dialect: this.getDialect(),
      distinct: true
    });
  }
  // Lazy load dialect to avoid circular dependency
  getDialect() {
    if (!this.dialect) {
      this.dialect = new SQLiteSyncDialect(this.dialectConfig);
    }
    return this.dialect;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/insert.js
var SQLiteInsertBuilder = class {
  static {
    __name(this, "SQLiteInsertBuilder");
  }
  constructor(table, session, dialect, withList) {
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.withList = withList;
  }
  static [entityKind] = "SQLiteInsertBuilder";
  values(values) {
    values = Array.isArray(values) ? values : [values];
    if (values.length === 0) {
      throw new Error("values() must be called with at least one value");
    }
    const mappedValues = values.map((entry) => {
      const result = {};
      const cols = this.table[Table.Symbol.Columns];
      for (const colKey of Object.keys(entry)) {
        const colValue = entry[colKey];
        result[colKey] = is(colValue, SQL) ? colValue : new Param(colValue, cols[colKey]);
      }
      return result;
    });
    return new SQLiteInsertBase(this.table, mappedValues, this.session, this.dialect, this.withList);
  }
  select(selectQuery) {
    const select = typeof selectQuery === "function" ? selectQuery(new QueryBuilder()) : selectQuery;
    if (!is(select, SQL) && !haveSameKeys(this.table[Columns], select._.selectedFields)) {
      throw new Error(
        "Insert select error: selected fields are not the same or are in a different order compared to the table definition"
      );
    }
    return new SQLiteInsertBase(this.table, select, this.session, this.dialect, this.withList, true);
  }
};
var SQLiteInsertBase = class extends QueryPromise {
  static {
    __name(this, "SQLiteInsertBase");
  }
  constructor(table, values, session, dialect, withList, select) {
    super();
    this.session = session;
    this.dialect = dialect;
    this.config = { table, values, withList, select };
  }
  static [entityKind] = "SQLiteInsert";
  /** @internal */
  config;
  returning(fields = this.config.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  /**
   * Adds an `on conflict do nothing` clause to the query.
   *
   * Calling this method simply avoids inserting a row as its alternative action.
   *
   * See docs: {@link https://orm.drizzle.team/docs/insert#on-conflict-do-nothing}
   *
   * @param config The `target` and `where` clauses.
   *
   * @example
   * ```ts
   * // Insert one row and cancel the insert if there's a conflict
   * await db.insert(cars)
   *   .values({ id: 1, brand: 'BMW' })
   *   .onConflictDoNothing();
   *
   * // Explicitly specify conflict target
   * await db.insert(cars)
   *   .values({ id: 1, brand: 'BMW' })
   *   .onConflictDoNothing({ target: cars.id });
   * ```
   */
  onConflictDoNothing(config = {}) {
    if (!this.config.onConflict) this.config.onConflict = [];
    if (config.target === void 0) {
      this.config.onConflict.push(sql` on conflict do nothing`);
    } else {
      const targetSql = Array.isArray(config.target) ? sql`${config.target}` : sql`${[config.target]}`;
      const whereSql = config.where ? sql` where ${config.where}` : sql``;
      this.config.onConflict.push(sql` on conflict ${targetSql} do nothing${whereSql}`);
    }
    return this;
  }
  /**
   * Adds an `on conflict do update` clause to the query.
   *
   * Calling this method will update the existing row that conflicts with the row proposed for insertion as its alternative action.
   *
   * See docs: {@link https://orm.drizzle.team/docs/insert#upserts-and-conflicts}
   *
   * @param config The `target`, `set` and `where` clauses.
   *
   * @example
   * ```ts
   * // Update the row if there's a conflict
   * await db.insert(cars)
   *   .values({ id: 1, brand: 'BMW' })
   *   .onConflictDoUpdate({
   *     target: cars.id,
   *     set: { brand: 'Porsche' }
   *   });
   *
   * // Upsert with 'where' clause
   * await db.insert(cars)
   *   .values({ id: 1, brand: 'BMW' })
   *   .onConflictDoUpdate({
   *     target: cars.id,
   *     set: { brand: 'newBMW' },
   *     where: sql`${cars.createdAt} > '2023-01-01'::date`,
   *   });
   * ```
   */
  onConflictDoUpdate(config) {
    if (config.where && (config.targetWhere || config.setWhere)) {
      throw new Error(
        'You cannot use both "where" and "targetWhere"/"setWhere" at the same time - "where" is deprecated, use "targetWhere" or "setWhere" instead.'
      );
    }
    if (!this.config.onConflict) this.config.onConflict = [];
    const whereSql = config.where ? sql` where ${config.where}` : void 0;
    const targetWhereSql = config.targetWhere ? sql` where ${config.targetWhere}` : void 0;
    const setWhereSql = config.setWhere ? sql` where ${config.setWhere}` : void 0;
    const targetSql = Array.isArray(config.target) ? sql`${config.target}` : sql`${[config.target]}`;
    const setSql = this.dialect.buildUpdateSet(this.config.table, mapUpdateSet(this.config.table, config.set));
    this.config.onConflict.push(
      sql` on conflict ${targetSql}${targetWhereSql} do update set ${setSql}${whereSql}${setWhereSql}`
    );
    return this;
  }
  /** @internal */
  getSQL() {
    return this.dialect.buildInsertQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  /** @internal */
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](
      this.dialect.sqlToQuery(this.getSQL()),
      this.config.returning,
      this.config.returning ? "all" : "run",
      true,
      void 0,
      {
        type: "insert",
        tables: extractUsedTable(this.config.table)
      }
    );
  }
  prepare() {
    return this._prepare(false);
  }
  run = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().run(placeholderValues);
  }, "run");
  all = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().all(placeholderValues);
  }, "all");
  get = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().get(placeholderValues);
  }, "get");
  values = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().values(placeholderValues);
  }, "values");
  async execute() {
    return this.config.returning ? this.all() : this.run();
  }
  $dynamic() {
    return this;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/update.js
var SQLiteUpdateBuilder = class {
  static {
    __name(this, "SQLiteUpdateBuilder");
  }
  constructor(table, session, dialect, withList) {
    this.table = table;
    this.session = session;
    this.dialect = dialect;
    this.withList = withList;
  }
  static [entityKind] = "SQLiteUpdateBuilder";
  set(values) {
    return new SQLiteUpdateBase(
      this.table,
      mapUpdateSet(this.table, values),
      this.session,
      this.dialect,
      this.withList
    );
  }
};
var SQLiteUpdateBase = class extends QueryPromise {
  static {
    __name(this, "SQLiteUpdateBase");
  }
  constructor(table, set, session, dialect, withList) {
    super();
    this.session = session;
    this.dialect = dialect;
    this.config = { set, table, withList, joins: [] };
  }
  static [entityKind] = "SQLiteUpdate";
  /** @internal */
  config;
  from(source) {
    this.config.from = source;
    return this;
  }
  createJoin(joinType) {
    return (table, on) => {
      const tableName = getTableLikeName(table);
      if (typeof tableName === "string" && this.config.joins.some((join) => join.alias === tableName)) {
        throw new Error(`Alias "${tableName}" is already used in this query`);
      }
      if (typeof on === "function") {
        const from = this.config.from ? is(table, SQLiteTable) ? table[Table.Symbol.Columns] : is(table, Subquery) ? table._.selectedFields : is(table, SQLiteViewBase) ? table[ViewBaseConfig].selectedFields : void 0 : void 0;
        on = on(
          new Proxy(
            this.config.table[Table.Symbol.Columns],
            new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })
          ),
          from && new Proxy(
            from,
            new SelectionProxyHandler({ sqlAliasedBehavior: "sql", sqlBehavior: "sql" })
          )
        );
      }
      this.config.joins.push({ on, table, joinType, alias: tableName });
      return this;
    };
  }
  leftJoin = this.createJoin("left");
  rightJoin = this.createJoin("right");
  innerJoin = this.createJoin("inner");
  fullJoin = this.createJoin("full");
  /**
   * Adds a 'where' clause to the query.
   *
   * Calling this method will update only those rows that fulfill a specified condition.
   *
   * See docs: {@link https://orm.drizzle.team/docs/update}
   *
   * @param where the 'where' clause.
   *
   * @example
   * You can use conditional operators and `sql function` to filter the rows to be updated.
   *
   * ```ts
   * // Update all cars with green color
   * db.update(cars).set({ color: 'red' })
   *   .where(eq(cars.color, 'green'));
   * // or
   * db.update(cars).set({ color: 'red' })
   *   .where(sql`${cars.color} = 'green'`)
   * ```
   *
   * You can logically combine conditional operators with `and()` and `or()` operators:
   *
   * ```ts
   * // Update all BMW cars with a green color
   * db.update(cars).set({ color: 'red' })
   *   .where(and(eq(cars.color, 'green'), eq(cars.brand, 'BMW')));
   *
   * // Update all cars with the green or blue color
   * db.update(cars).set({ color: 'red' })
   *   .where(or(eq(cars.color, 'green'), eq(cars.color, 'blue')));
   * ```
   */
  where(where) {
    this.config.where = where;
    return this;
  }
  orderBy(...columns) {
    if (typeof columns[0] === "function") {
      const orderBy = columns[0](
        new Proxy(
          this.config.table[Table.Symbol.Columns],
          new SelectionProxyHandler({ sqlAliasedBehavior: "alias", sqlBehavior: "sql" })
        )
      );
      const orderByArray = Array.isArray(orderBy) ? orderBy : [orderBy];
      this.config.orderBy = orderByArray;
    } else {
      const orderByArray = columns;
      this.config.orderBy = orderByArray;
    }
    return this;
  }
  limit(limit) {
    this.config.limit = limit;
    return this;
  }
  returning(fields = this.config.table[SQLiteTable.Symbol.Columns]) {
    this.config.returning = orderSelectedFields(fields);
    return this;
  }
  /** @internal */
  getSQL() {
    return this.dialect.buildUpdateQuery(this.config);
  }
  toSQL() {
    const { typings: _typings, ...rest } = this.dialect.sqlToQuery(this.getSQL());
    return rest;
  }
  /** @internal */
  _prepare(isOneTimeQuery = true) {
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](
      this.dialect.sqlToQuery(this.getSQL()),
      this.config.returning,
      this.config.returning ? "all" : "run",
      true,
      void 0,
      {
        type: "insert",
        tables: extractUsedTable(this.config.table)
      }
    );
  }
  prepare() {
    return this._prepare(false);
  }
  run = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().run(placeholderValues);
  }, "run");
  all = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().all(placeholderValues);
  }, "all");
  get = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().get(placeholderValues);
  }, "get");
  values = /* @__PURE__ */ __name((placeholderValues) => {
    return this._prepare().values(placeholderValues);
  }, "values");
  async execute() {
    return this.config.returning ? this.all() : this.run();
  }
  $dynamic() {
    return this;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/count.js
var SQLiteCountBuilder = class _SQLiteCountBuilder extends SQL {
  static {
    __name(this, "SQLiteCountBuilder");
  }
  constructor(params) {
    super(_SQLiteCountBuilder.buildEmbeddedCount(params.source, params.filters).queryChunks);
    this.params = params;
    this.session = params.session;
    this.sql = _SQLiteCountBuilder.buildCount(
      params.source,
      params.filters
    );
  }
  sql;
  static [entityKind] = "SQLiteCountBuilderAsync";
  [Symbol.toStringTag] = "SQLiteCountBuilderAsync";
  session;
  static buildEmbeddedCount(source, filters) {
    return sql`(select count(*) from ${source}${sql.raw(" where ").if(filters)}${filters})`;
  }
  static buildCount(source, filters) {
    return sql`select count(*) from ${source}${sql.raw(" where ").if(filters)}${filters}`;
  }
  then(onfulfilled, onrejected) {
    return Promise.resolve(this.session.count(this.sql)).then(
      onfulfilled,
      onrejected
    );
  }
  catch(onRejected) {
    return this.then(void 0, onRejected);
  }
  finally(onFinally) {
    return this.then(
      (value) => {
        onFinally?.();
        return value;
      },
      (reason) => {
        onFinally?.();
        throw reason;
      }
    );
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/query.js
var RelationalQueryBuilder = class {
  static {
    __name(this, "RelationalQueryBuilder");
  }
  constructor(mode, fullSchema, schema, tableNamesMap, table, tableConfig, dialect, session) {
    this.mode = mode;
    this.fullSchema = fullSchema;
    this.schema = schema;
    this.tableNamesMap = tableNamesMap;
    this.table = table;
    this.tableConfig = tableConfig;
    this.dialect = dialect;
    this.session = session;
  }
  static [entityKind] = "SQLiteAsyncRelationalQueryBuilder";
  findMany(config) {
    return this.mode === "sync" ? new SQLiteSyncRelationalQuery(
      this.fullSchema,
      this.schema,
      this.tableNamesMap,
      this.table,
      this.tableConfig,
      this.dialect,
      this.session,
      config ? config : {},
      "many"
    ) : new SQLiteRelationalQuery(
      this.fullSchema,
      this.schema,
      this.tableNamesMap,
      this.table,
      this.tableConfig,
      this.dialect,
      this.session,
      config ? config : {},
      "many"
    );
  }
  findFirst(config) {
    return this.mode === "sync" ? new SQLiteSyncRelationalQuery(
      this.fullSchema,
      this.schema,
      this.tableNamesMap,
      this.table,
      this.tableConfig,
      this.dialect,
      this.session,
      config ? { ...config, limit: 1 } : { limit: 1 },
      "first"
    ) : new SQLiteRelationalQuery(
      this.fullSchema,
      this.schema,
      this.tableNamesMap,
      this.table,
      this.tableConfig,
      this.dialect,
      this.session,
      config ? { ...config, limit: 1 } : { limit: 1 },
      "first"
    );
  }
};
var SQLiteRelationalQuery = class extends QueryPromise {
  static {
    __name(this, "SQLiteRelationalQuery");
  }
  constructor(fullSchema, schema, tableNamesMap, table, tableConfig, dialect, session, config, mode) {
    super();
    this.fullSchema = fullSchema;
    this.schema = schema;
    this.tableNamesMap = tableNamesMap;
    this.table = table;
    this.tableConfig = tableConfig;
    this.dialect = dialect;
    this.session = session;
    this.config = config;
    this.mode = mode;
  }
  static [entityKind] = "SQLiteAsyncRelationalQuery";
  /** @internal */
  mode;
  /** @internal */
  getSQL() {
    return this.dialect.buildRelationalQuery({
      fullSchema: this.fullSchema,
      schema: this.schema,
      tableNamesMap: this.tableNamesMap,
      table: this.table,
      tableConfig: this.tableConfig,
      queryConfig: this.config,
      tableAlias: this.tableConfig.tsName
    }).sql;
  }
  /** @internal */
  _prepare(isOneTimeQuery = false) {
    const { query, builtQuery } = this._toSQL();
    return this.session[isOneTimeQuery ? "prepareOneTimeQuery" : "prepareQuery"](
      builtQuery,
      void 0,
      this.mode === "first" ? "get" : "all",
      true,
      (rawRows, mapColumnValue) => {
        const rows = rawRows.map(
          (row) => mapRelationalRow(this.schema, this.tableConfig, row, query.selection, mapColumnValue)
        );
        if (this.mode === "first") {
          return rows[0];
        }
        return rows;
      }
    );
  }
  prepare() {
    return this._prepare(false);
  }
  _toSQL() {
    const query = this.dialect.buildRelationalQuery({
      fullSchema: this.fullSchema,
      schema: this.schema,
      tableNamesMap: this.tableNamesMap,
      table: this.table,
      tableConfig: this.tableConfig,
      queryConfig: this.config,
      tableAlias: this.tableConfig.tsName
    });
    const builtQuery = this.dialect.sqlToQuery(query.sql);
    return { query, builtQuery };
  }
  toSQL() {
    return this._toSQL().builtQuery;
  }
  /** @internal */
  executeRaw() {
    if (this.mode === "first") {
      return this._prepare(false).get();
    }
    return this._prepare(false).all();
  }
  async execute() {
    return this.executeRaw();
  }
};
var SQLiteSyncRelationalQuery = class extends SQLiteRelationalQuery {
  static {
    __name(this, "SQLiteSyncRelationalQuery");
  }
  static [entityKind] = "SQLiteSyncRelationalQuery";
  sync() {
    return this.executeRaw();
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/query-builders/raw.js
var SQLiteRaw = class extends QueryPromise {
  static {
    __name(this, "SQLiteRaw");
  }
  constructor(execute, getSQL, action, dialect, mapBatchResult) {
    super();
    this.execute = execute;
    this.getSQL = getSQL;
    this.dialect = dialect;
    this.mapBatchResult = mapBatchResult;
    this.config = { action };
  }
  static [entityKind] = "SQLiteRaw";
  /** @internal */
  config;
  getQuery() {
    return { ...this.dialect.sqlToQuery(this.getSQL()), method: this.config.action };
  }
  mapResult(result, isFromBatch) {
    return isFromBatch ? this.mapBatchResult(result) : result;
  }
  _prepare() {
    return this;
  }
  /** @internal */
  isResponseInArrayMode() {
    return false;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/db.js
var BaseSQLiteDatabase = class {
  static {
    __name(this, "BaseSQLiteDatabase");
  }
  constructor(resultKind, dialect, session, schema) {
    this.resultKind = resultKind;
    this.dialect = dialect;
    this.session = session;
    this._ = schema ? {
      schema: schema.schema,
      fullSchema: schema.fullSchema,
      tableNamesMap: schema.tableNamesMap
    } : {
      schema: void 0,
      fullSchema: {},
      tableNamesMap: {}
    };
    this.query = {};
    const query = this.query;
    if (this._.schema) {
      for (const [tableName, columns] of Object.entries(this._.schema)) {
        query[tableName] = new RelationalQueryBuilder(
          resultKind,
          schema.fullSchema,
          this._.schema,
          this._.tableNamesMap,
          schema.fullSchema[tableName],
          columns,
          dialect,
          session
        );
      }
    }
    this.$cache = { invalidate: /* @__PURE__ */ __name(async (_params) => {
    }, "invalidate") };
  }
  static [entityKind] = "BaseSQLiteDatabase";
  query;
  /**
   * Creates a subquery that defines a temporary named result set as a CTE.
   *
   * It is useful for breaking down complex queries into simpler parts and for reusing the result set in subsequent parts of the query.
   *
   * See docs: {@link https://orm.drizzle.team/docs/select#with-clause}
   *
   * @param alias The alias for the subquery.
   *
   * Failure to provide an alias will result in a DrizzleTypeError, preventing the subquery from being referenced in other queries.
   *
   * @example
   *
   * ```ts
   * // Create a subquery with alias 'sq' and use it in the select query
   * const sq = db.$with('sq').as(db.select().from(users).where(eq(users.id, 42)));
   *
   * const result = await db.with(sq).select().from(sq);
   * ```
   *
   * To select arbitrary SQL values as fields in a CTE and reference them in other CTEs or in the main query, you need to add aliases to them:
   *
   * ```ts
   * // Select an arbitrary SQL value as a field in a CTE and reference it in the main query
   * const sq = db.$with('sq').as(db.select({
   *   name: sql<string>`upper(${users.name})`.as('name'),
   * })
   * .from(users));
   *
   * const result = await db.with(sq).select({ name: sq.name }).from(sq);
   * ```
   */
  $with = /* @__PURE__ */ __name((alias, selection) => {
    const self = this;
    const as = /* @__PURE__ */ __name((qb) => {
      if (typeof qb === "function") {
        qb = qb(new QueryBuilder(self.dialect));
      }
      return new Proxy(
        new WithSubquery(
          qb.getSQL(),
          selection ?? ("getSelectedFields" in qb ? qb.getSelectedFields() ?? {} : {}),
          alias,
          true
        ),
        new SelectionProxyHandler({ alias, sqlAliasedBehavior: "alias", sqlBehavior: "error" })
      );
    }, "as");
    return { as };
  }, "$with");
  $count(source, filters) {
    return new SQLiteCountBuilder({ source, filters, session: this.session });
  }
  /**
   * Incorporates a previously defined CTE (using `$with`) into the main query.
   *
   * This method allows the main query to reference a temporary named result set.
   *
   * See docs: {@link https://orm.drizzle.team/docs/select#with-clause}
   *
   * @param queries The CTEs to incorporate into the main query.
   *
   * @example
   *
   * ```ts
   * // Define a subquery 'sq' as a CTE using $with
   * const sq = db.$with('sq').as(db.select().from(users).where(eq(users.id, 42)));
   *
   * // Incorporate the CTE 'sq' into the main query and select from it
   * const result = await db.with(sq).select().from(sq);
   * ```
   */
  with(...queries) {
    const self = this;
    function select(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? void 0,
        session: self.session,
        dialect: self.dialect,
        withList: queries
      });
    }
    __name(select, "select");
    function selectDistinct(fields) {
      return new SQLiteSelectBuilder({
        fields: fields ?? void 0,
        session: self.session,
        dialect: self.dialect,
        withList: queries,
        distinct: true
      });
    }
    __name(selectDistinct, "selectDistinct");
    function update(table) {
      return new SQLiteUpdateBuilder(table, self.session, self.dialect, queries);
    }
    __name(update, "update");
    function insert(into) {
      return new SQLiteInsertBuilder(into, self.session, self.dialect, queries);
    }
    __name(insert, "insert");
    function delete_(from) {
      return new SQLiteDeleteBase(from, self.session, self.dialect, queries);
    }
    __name(delete_, "delete_");
    return { select, selectDistinct, update, insert, delete: delete_ };
  }
  select(fields) {
    return new SQLiteSelectBuilder({ fields: fields ?? void 0, session: this.session, dialect: this.dialect });
  }
  selectDistinct(fields) {
    return new SQLiteSelectBuilder({
      fields: fields ?? void 0,
      session: this.session,
      dialect: this.dialect,
      distinct: true
    });
  }
  /**
   * Creates an update query.
   *
   * Calling this method without `.where()` clause will update all rows in a table. The `.where()` clause specifies which rows should be updated.
   *
   * Use `.set()` method to specify which values to update.
   *
   * See docs: {@link https://orm.drizzle.team/docs/update}
   *
   * @param table The table to update.
   *
   * @example
   *
   * ```ts
   * // Update all rows in the 'cars' table
   * await db.update(cars).set({ color: 'red' });
   *
   * // Update rows with filters and conditions
   * await db.update(cars).set({ color: 'red' }).where(eq(cars.brand, 'BMW'));
   *
   * // Update with returning clause
   * const updatedCar: Car[] = await db.update(cars)
   *   .set({ color: 'red' })
   *   .where(eq(cars.id, 1))
   *   .returning();
   * ```
   */
  update(table) {
    return new SQLiteUpdateBuilder(table, this.session, this.dialect);
  }
  $cache;
  /**
   * Creates an insert query.
   *
   * Calling this method will create new rows in a table. Use `.values()` method to specify which values to insert.
   *
   * See docs: {@link https://orm.drizzle.team/docs/insert}
   *
   * @param table The table to insert into.
   *
   * @example
   *
   * ```ts
   * // Insert one row
   * await db.insert(cars).values({ brand: 'BMW' });
   *
   * // Insert multiple rows
   * await db.insert(cars).values([{ brand: 'BMW' }, { brand: 'Porsche' }]);
   *
   * // Insert with returning clause
   * const insertedCar: Car[] = await db.insert(cars)
   *   .values({ brand: 'BMW' })
   *   .returning();
   * ```
   */
  insert(into) {
    return new SQLiteInsertBuilder(into, this.session, this.dialect);
  }
  /**
   * Creates a delete query.
   *
   * Calling this method without `.where()` clause will delete all rows in a table. The `.where()` clause specifies which rows should be deleted.
   *
   * See docs: {@link https://orm.drizzle.team/docs/delete}
   *
   * @param table The table to delete from.
   *
   * @example
   *
   * ```ts
   * // Delete all rows in the 'cars' table
   * await db.delete(cars);
   *
   * // Delete rows with filters and conditions
   * await db.delete(cars).where(eq(cars.color, 'green'));
   *
   * // Delete with returning clause
   * const deletedCar: Car[] = await db.delete(cars)
   *   .where(eq(cars.id, 1))
   *   .returning();
   * ```
   */
  delete(from) {
    return new SQLiteDeleteBase(from, this.session, this.dialect);
  }
  run(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(
        async () => this.session.run(sequel),
        () => sequel,
        "run",
        this.dialect,
        this.session.extractRawRunValueFromBatchResult.bind(this.session)
      );
    }
    return this.session.run(sequel);
  }
  all(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(
        async () => this.session.all(sequel),
        () => sequel,
        "all",
        this.dialect,
        this.session.extractRawAllValueFromBatchResult.bind(this.session)
      );
    }
    return this.session.all(sequel);
  }
  get(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(
        async () => this.session.get(sequel),
        () => sequel,
        "get",
        this.dialect,
        this.session.extractRawGetValueFromBatchResult.bind(this.session)
      );
    }
    return this.session.get(sequel);
  }
  values(query) {
    const sequel = typeof query === "string" ? sql.raw(query) : query.getSQL();
    if (this.resultKind === "async") {
      return new SQLiteRaw(
        async () => this.session.values(sequel),
        () => sequel,
        "values",
        this.dialect,
        this.session.extractRawValuesValueFromBatchResult.bind(this.session)
      );
    }
    return this.session.values(sequel);
  }
  transaction(transaction, config) {
    return this.session.transaction(transaction, config);
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/cache/core/cache.js
var Cache = class {
  static {
    __name(this, "Cache");
  }
  static [entityKind] = "Cache";
};
var NoopCache = class extends Cache {
  static {
    __name(this, "NoopCache");
  }
  strategy() {
    return "all";
  }
  static [entityKind] = "NoopCache";
  async get(_key) {
    return void 0;
  }
  async put(_hashedQuery, _response, _tables, _config) {
  }
  async onMutate(_params) {
  }
};
async function hashQuery(sql2, params) {
  const dataToHash = `${sql2}-${JSON.stringify(params)}`;
  const encoder2 = new TextEncoder();
  const data = encoder2.encode(dataToHash);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = [...new Uint8Array(hashBuffer)];
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
  return hashHex;
}
__name(hashQuery, "hashQuery");

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/sqlite-core/session.js
var ExecuteResultSync = class extends QueryPromise {
  static {
    __name(this, "ExecuteResultSync");
  }
  constructor(resultCb) {
    super();
    this.resultCb = resultCb;
  }
  static [entityKind] = "ExecuteResultSync";
  async execute() {
    return this.resultCb();
  }
  sync() {
    return this.resultCb();
  }
};
var SQLitePreparedQuery = class {
  static {
    __name(this, "SQLitePreparedQuery");
  }
  constructor(mode, executeMethod, query, cache, queryMetadata, cacheConfig) {
    this.mode = mode;
    this.executeMethod = executeMethod;
    this.query = query;
    this.cache = cache;
    this.queryMetadata = queryMetadata;
    this.cacheConfig = cacheConfig;
    if (cache && cache.strategy() === "all" && cacheConfig === void 0) {
      this.cacheConfig = { enable: true, autoInvalidate: true };
    }
    if (!this.cacheConfig?.enable) {
      this.cacheConfig = void 0;
    }
  }
  static [entityKind] = "PreparedQuery";
  /** @internal */
  joinsNotNullableMap;
  /** @internal */
  async queryWithCache(queryString, params, query) {
    if (this.cache === void 0 || is(this.cache, NoopCache) || this.queryMetadata === void 0) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (this.cacheConfig && !this.cacheConfig.enable) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if ((this.queryMetadata.type === "insert" || this.queryMetadata.type === "update" || this.queryMetadata.type === "delete") && this.queryMetadata.tables.length > 0) {
      try {
        const [res] = await Promise.all([
          query(),
          this.cache.onMutate({ tables: this.queryMetadata.tables })
        ]);
        return res;
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (!this.cacheConfig) {
      try {
        return await query();
      } catch (e) {
        throw new DrizzleQueryError(queryString, params, e);
      }
    }
    if (this.queryMetadata.type === "select") {
      const fromCache = await this.cache.get(
        this.cacheConfig.tag ?? await hashQuery(queryString, params),
        this.queryMetadata.tables,
        this.cacheConfig.tag !== void 0,
        this.cacheConfig.autoInvalidate
      );
      if (fromCache === void 0) {
        let result;
        try {
          result = await query();
        } catch (e) {
          throw new DrizzleQueryError(queryString, params, e);
        }
        await this.cache.put(
          this.cacheConfig.tag ?? await hashQuery(queryString, params),
          result,
          // make sure we send tables that were used in a query only if user wants to invalidate it on each write
          this.cacheConfig.autoInvalidate ? this.queryMetadata.tables : [],
          this.cacheConfig.tag !== void 0,
          this.cacheConfig.config
        );
        return result;
      }
      return fromCache;
    }
    try {
      return await query();
    } catch (e) {
      throw new DrizzleQueryError(queryString, params, e);
    }
  }
  getQuery() {
    return this.query;
  }
  mapRunResult(result, _isFromBatch) {
    return result;
  }
  mapAllResult(_result, _isFromBatch) {
    throw new Error("Not implemented");
  }
  mapGetResult(_result, _isFromBatch) {
    throw new Error("Not implemented");
  }
  execute(placeholderValues) {
    if (this.mode === "async") {
      return this[this.executeMethod](placeholderValues);
    }
    return new ExecuteResultSync(() => this[this.executeMethod](placeholderValues));
  }
  mapResult(response, isFromBatch) {
    switch (this.executeMethod) {
      case "run": {
        return this.mapRunResult(response, isFromBatch);
      }
      case "all": {
        return this.mapAllResult(response, isFromBatch);
      }
      case "get": {
        return this.mapGetResult(response, isFromBatch);
      }
    }
  }
};
var SQLiteSession = class {
  static {
    __name(this, "SQLiteSession");
  }
  constructor(dialect) {
    this.dialect = dialect;
  }
  static [entityKind] = "SQLiteSession";
  prepareOneTimeQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper, queryMetadata, cacheConfig) {
    return this.prepareQuery(
      query,
      fields,
      executeMethod,
      isResponseInArrayMode,
      customResultMapper,
      queryMetadata,
      cacheConfig
    );
  }
  run(query) {
    const staticQuery = this.dialect.sqlToQuery(query);
    try {
      return this.prepareOneTimeQuery(staticQuery, void 0, "run", false).run();
    } catch (err) {
      throw new DrizzleError({ cause: err, message: `Failed to run the query '${staticQuery.sql}'` });
    }
  }
  /** @internal */
  extractRawRunValueFromBatchResult(result) {
    return result;
  }
  all(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), void 0, "run", false).all();
  }
  /** @internal */
  extractRawAllValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
  get(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), void 0, "run", false).get();
  }
  /** @internal */
  extractRawGetValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
  values(query) {
    return this.prepareOneTimeQuery(this.dialect.sqlToQuery(query), void 0, "run", false).values();
  }
  async count(sql2) {
    const result = await this.values(sql2);
    return result[0][0];
  }
  /** @internal */
  extractRawValuesValueFromBatchResult(_result) {
    throw new Error("Not implemented");
  }
};
var SQLiteTransaction = class extends BaseSQLiteDatabase {
  static {
    __name(this, "SQLiteTransaction");
  }
  constructor(resultType, dialect, session, schema, nestedIndex = 0) {
    super(resultType, dialect, session, schema);
    this.schema = schema;
    this.nestedIndex = nestedIndex;
  }
  static [entityKind] = "SQLiteTransaction";
  rollback() {
    throw new TransactionRollbackError();
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/d1/session.js
var SQLiteD1Session = class extends SQLiteSession {
  static {
    __name(this, "SQLiteD1Session");
  }
  constructor(client, dialect, schema, options = {}) {
    super(dialect);
    this.client = client;
    this.schema = schema;
    this.options = options;
    this.logger = options.logger ?? new NoopLogger();
    this.cache = options.cache ?? new NoopCache();
  }
  static [entityKind] = "SQLiteD1Session";
  logger;
  cache;
  prepareQuery(query, fields, executeMethod, isResponseInArrayMode, customResultMapper, queryMetadata, cacheConfig) {
    const stmt = this.client.prepare(query.sql);
    return new D1PreparedQuery(
      stmt,
      query,
      this.logger,
      this.cache,
      queryMetadata,
      cacheConfig,
      fields,
      executeMethod,
      isResponseInArrayMode,
      customResultMapper
    );
  }
  async batch(queries) {
    const preparedQueries = [];
    const builtQueries = [];
    for (const query of queries) {
      const preparedQuery = query._prepare();
      const builtQuery = preparedQuery.getQuery();
      preparedQueries.push(preparedQuery);
      if (builtQuery.params.length > 0) {
        builtQueries.push(preparedQuery.stmt.bind(...builtQuery.params));
      } else {
        const builtQuery2 = preparedQuery.getQuery();
        builtQueries.push(
          this.client.prepare(builtQuery2.sql).bind(...builtQuery2.params)
        );
      }
    }
    const batchResults = await this.client.batch(builtQueries);
    return batchResults.map((result, i) => preparedQueries[i].mapResult(result, true));
  }
  extractRawAllValueFromBatchResult(result) {
    return result.results;
  }
  extractRawGetValueFromBatchResult(result) {
    return result.results[0];
  }
  extractRawValuesValueFromBatchResult(result) {
    return d1ToRawMapping(result.results);
  }
  async transaction(transaction, config) {
    const tx = new D1Transaction("async", this.dialect, this, this.schema);
    await this.run(sql.raw(`begin${config?.behavior ? " " + config.behavior : ""}`));
    try {
      const result = await transaction(tx);
      await this.run(sql`commit`);
      return result;
    } catch (err) {
      await this.run(sql`rollback`);
      throw err;
    }
  }
};
var D1Transaction = class _D1Transaction extends SQLiteTransaction {
  static {
    __name(this, "D1Transaction");
  }
  static [entityKind] = "D1Transaction";
  async transaction(transaction) {
    const savepointName = `sp${this.nestedIndex}`;
    const tx = new _D1Transaction("async", this.dialect, this.session, this.schema, this.nestedIndex + 1);
    await this.session.run(sql.raw(`savepoint ${savepointName}`));
    try {
      const result = await transaction(tx);
      await this.session.run(sql.raw(`release savepoint ${savepointName}`));
      return result;
    } catch (err) {
      await this.session.run(sql.raw(`rollback to savepoint ${savepointName}`));
      throw err;
    }
  }
};
function d1ToRawMapping(results) {
  const rows = [];
  for (const row of results) {
    const entry = Object.keys(row).map((k) => row[k]);
    rows.push(entry);
  }
  return rows;
}
__name(d1ToRawMapping, "d1ToRawMapping");
var D1PreparedQuery = class extends SQLitePreparedQuery {
  static {
    __name(this, "D1PreparedQuery");
  }
  constructor(stmt, query, logger, cache, queryMetadata, cacheConfig, fields, executeMethod, _isResponseInArrayMode, customResultMapper) {
    super("async", executeMethod, query, cache, queryMetadata, cacheConfig);
    this.logger = logger;
    this._isResponseInArrayMode = _isResponseInArrayMode;
    this.customResultMapper = customResultMapper;
    this.fields = fields;
    this.stmt = stmt;
  }
  static [entityKind] = "D1PreparedQuery";
  /** @internal */
  customResultMapper;
  /** @internal */
  fields;
  /** @internal */
  stmt;
  async run(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    return await this.queryWithCache(this.query.sql, params, async () => {
      return this.stmt.bind(...params).run();
    });
  }
  async all(placeholderValues) {
    const { fields, query, logger, stmt, customResultMapper } = this;
    if (!fields && !customResultMapper) {
      const params = fillPlaceholders(query.params, placeholderValues ?? {});
      logger.logQuery(query.sql, params);
      return await this.queryWithCache(query.sql, params, async () => {
        return stmt.bind(...params).all().then(({ results }) => this.mapAllResult(results));
      });
    }
    const rows = await this.values(placeholderValues);
    return this.mapAllResult(rows);
  }
  mapAllResult(rows, isFromBatch) {
    if (isFromBatch) {
      rows = d1ToRawMapping(rows.results);
    }
    if (!this.fields && !this.customResultMapper) {
      return rows;
    }
    if (this.customResultMapper) {
      return this.customResultMapper(rows);
    }
    return rows.map((row) => mapResultRow(this.fields, row, this.joinsNotNullableMap));
  }
  async get(placeholderValues) {
    const { fields, joinsNotNullableMap, query, logger, stmt, customResultMapper } = this;
    if (!fields && !customResultMapper) {
      const params = fillPlaceholders(query.params, placeholderValues ?? {});
      logger.logQuery(query.sql, params);
      return await this.queryWithCache(query.sql, params, async () => {
        return stmt.bind(...params).all().then(({ results }) => results[0]);
      });
    }
    const rows = await this.values(placeholderValues);
    if (!rows[0]) {
      return void 0;
    }
    if (customResultMapper) {
      return customResultMapper(rows);
    }
    return mapResultRow(fields, rows[0], joinsNotNullableMap);
  }
  mapGetResult(result, isFromBatch) {
    if (isFromBatch) {
      result = d1ToRawMapping(result.results)[0];
    }
    if (!this.fields && !this.customResultMapper) {
      return result;
    }
    if (this.customResultMapper) {
      return this.customResultMapper([result]);
    }
    return mapResultRow(this.fields, result, this.joinsNotNullableMap);
  }
  async values(placeholderValues) {
    const params = fillPlaceholders(this.query.params, placeholderValues ?? {});
    this.logger.logQuery(this.query.sql, params);
    return await this.queryWithCache(this.query.sql, params, async () => {
      return this.stmt.bind(...params).raw();
    });
  }
  /** @internal */
  isResponseInArrayMode() {
    return this._isResponseInArrayMode;
  }
};

// ../../node_modules/.pnpm/drizzle-orm@0.45.4_@cloudflare+workers-types@5.20261229.1/node_modules/drizzle-orm/d1/driver.js
var DrizzleD1Database = class extends BaseSQLiteDatabase {
  static {
    __name(this, "DrizzleD1Database");
  }
  static [entityKind] = "D1Database";
  async batch(batch) {
    return this.session.batch(batch);
  }
};
function drizzle(client, config = {}) {
  const dialect = new SQLiteAsyncDialect({ casing: config.casing });
  let logger;
  if (config.logger === true) {
    logger = new DefaultLogger();
  } else if (config.logger !== false) {
    logger = config.logger;
  }
  let schema;
  if (config.schema) {
    const tablesConfig = extractTablesRelationalConfig(
      config.schema,
      createTableRelationsHelpers
    );
    schema = {
      fullSchema: config.schema,
      schema: tablesConfig.tables,
      tableNamesMap: tablesConfig.tableNamesMap
    };
  }
  const session = new SQLiteD1Session(client, dialect, schema, { logger, cache: config.cache });
  const db = new DrizzleD1Database("async", dialect, session, schema);
  db.$client = client;
  db.$cache = config.cache;
  if (db.$cache) {
    db.$cache["invalidate"] = config.cache?.onMutate;
  }
  return db;
}
__name(drizzle, "drizzle");

// ../../packages/db/src/schema.ts
var schema_exports = {};
__export(schema_exports, {
  apiTokens: () => apiTokens,
  blobTombstones: () => blobTombstones,
  blobs: () => blobs,
  deployments: () => deployments,
  domains: () => domains,
  envVars: () => envVars,
  projectRepositories: () => projectRepositories,
  projects: () => projects,
  sessions: () => sessions,
  teamMembers: () => teamMembers,
  teams: () => teams,
  users: () => users
});
var users = sqliteTable("users", {
  id: text("id").primaryKey(),
  githubId: integer("github_id").unique(),
  login: text("login").notNull(),
  name: text("name"),
  avatarUrl: text("avatar_url"),
  createdAt: integer("created_at").notNull()
});
var sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 of the session cookie value; the raw value is never stored. */
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull()
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
);
var teams = sqliteTable("teams", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: integer("created_at").notNull()
});
var teamMembers = sqliteTable(
  "team_members",
  {
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: ["owner", "member"] }).notNull(),
    createdAt: integer("created_at").notNull()
  },
  (t) => [primaryKey({ columns: [t.teamId, t.userId] }), index("team_members_user_idx").on(t.userId)]
);
var apiTokens = sqliteTable(
  "api_tokens",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    /** SHA-256 of the token; the raw token is shown once and never stored. */
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: integer("created_at").notNull(),
    lastUsedAt: integer("last_used_at"),
    /** Set for short-lived tokens; the token stops working after this time. */
    expiresAt: integer("expires_at"),
    /** Set for tokens that may only deploy to one project. */
    scopeProjectId: text("scope_project_id").references(() => projects.id, { onDelete: "cascade" }),
    /** The repository a scoped token was issued to, as verified by GitHub. */
    scopeRepo: text("scope_repo"),
    /** Set when a scoped token may create preview deployments only. */
    scopePreviewOnly: integer("scope_preview_only", { mode: "boolean" })
  },
  (t) => [index("api_tokens_team_idx").on(t.teamId)]
);
var projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    /** Also the DNS label of the project, so unique across all teams. */
    name: text("name").notNull().unique(),
    productionDeploymentId: text("production_deployment_id"),
    /** Password protection: null (off), "previews" or "all". */
    protectionMode: text("protection_mode"),
    /** The stored password as JSON (salt, derived key, work factor). Never the password. */
    protection: text("protection"),
    /** Remove preview deployments older than this many days. Null keeps them for good. */
    previewRetentionDays: integer("preview_retention_days"),
    createdAt: integer("created_at").notNull()
  },
  (t) => [index("projects_team_idx").on(t.teamId)]
);
var envVars = sqliteTable(
  "env_vars",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    target: text("target", { enum: ["production", "preview", "development"] }).notNull(),
    /** Encrypted with the server's VIRGA_ENV_KEY; never the plain value. */
    value: text("value").notNull(),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull()
  },
  (t) => [uniqueIndex("env_vars_slot_idx").on(t.projectId, t.key, t.target)]
);
var projectRepositories = sqliteTable(
  "project_repositories",
  {
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    /** Lowercase `owner/name`. */
    repo: text("repo").notNull(),
    /**
     * GitHub's permanent id of the repository, recorded the first time one of
     * its workflows deploys. A name can be re-registered by someone else; the
     * id cannot, so later tokens must carry the same id.
     */
    repoId: text("repo_id"),
    /** If set, only this branch may deploy to production; other branches get previews. */
    productionBranch: text("production_branch"),
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull()
  },
  (t) => [primaryKey({ columns: [t.projectId, t.repo] })]
);
var domains = sqliteTable(
  "domains",
  {
    /** Lowercase hostname. Unique across the whole install. */
    hostname: text("hostname").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull()
  },
  (t) => [index("domains_project_idx").on(t.projectId)]
);
var deployments = sqliteTable(
  "deployments",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    target: text("target", { enum: ["preview", "production"] }).notNull(),
    status: text("status", { enum: ["uploading", "ready", "failed"] }).notNull(),
    /** The deployment's own immutable hostname. */
    hostname: text("hostname").notNull(),
    fileCount: integer("file_count").notNull(),
    totalSize: integer("total_size").notNull(),
    createdAt: integer("created_at").notNull(),
    readyAt: integer("ready_at"),
    /** Set when the deploy ran from a Git checkout, e.g. in GitHub Actions. */
    gitRepo: text("git_repo"),
    gitSha: text("git_sha"),
    gitRef: text("git_ref"),
    /** Whether this deployment is included in its files' `refs` counts. */
    blobsCounted: integer("blobs_counted", { mode: "boolean" }).notNull().default(false)
  },
  (t) => [
    index("deployments_project_idx").on(t.projectId, t.createdAt),
    uniqueIndex("deployments_hostname_idx").on(t.hostname)
  ]
);
var blobs = sqliteTable(
  "blobs",
  {
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    sha256: text("sha256").notNull(),
    size: integer("size").notNull(),
    createdAt: integer("created_at").notNull(),
    /** How many counted deployments contain this file. */
    refs: integer("refs").notNull().default(0),
    /** When the count last fell to zero, or the file was last uploaded or listed unused. */
    unreferencedAt: integer("unreferenced_at")
  },
  (t) => [primaryKey({ columns: [t.teamId, t.sha256] })]
);
var blobTombstones = sqliteTable(
  "blob_tombstones",
  {
    teamId: text("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
    sha256: text("sha256").notNull(),
    createdAt: integer("created_at").notNull(),
    /** When the object was deleted from storage; null until then. */
    r2DeletedAt: integer("r2_deleted_at")
  },
  (t) => [primaryKey({ columns: [t.teamId, t.sha256] })]
);

// ../../packages/db/src/protection.ts
var PROTECTION_MODES = ["previews", "all"];
var PROTECTION_COOKIE = "__virga_pw";
var PROTECTION_PATH = "/_virga/password";
var PROTECTION_COOKIE_DAYS = 7;
var MIN_PASSWORD_LENGTH = 8;
var MAX_PASSWORD_LENGTH = 200;
var ITERATIONS = 1e4;
var encoder = new TextEncoder();
var toBase64 = /* @__PURE__ */ __name((bytes) => btoa(String.fromCharCode(...bytes)), "toBase64");
var fromBase64 = /* @__PURE__ */ __name((value) => Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0)), "fromBase64");
async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt.slice().buffer, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}
__name(derive, "derive");
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
__name(sameBytes, "sameBytes");
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { s: toBase64(salt), h: toBase64(await derive(password, salt, ITERATIONS)), i: ITERATIONS };
}
__name(hashPassword, "hashPassword");
async function verifyPassword(password, stored) {
  if (password.length > MAX_PASSWORD_LENGTH) return false;
  try {
    return sameBytes(await derive(password, fromBase64(stored.s), stored.i), fromBase64(stored.h));
  } catch {
    return false;
  }
}
__name(verifyPassword, "verifyPassword");
async function accessCookieValue(stored, hostname) {
  const key = await crypto.subtle.importKey("raw", fromBase64(stored.h), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign"
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(hostname)));
  return toBase64(mac).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(accessCookieValue, "accessCookieValue");
async function hasAccess(cookie, stored, hostname) {
  if (!cookie) return false;
  try {
    return sameBytes(encoder.encode(cookie), encoder.encode(await accessCookieValue(stored, hostname)));
  } catch {
    return false;
  }
}
__name(hasAccess, "hasAccess");

// ../../packages/db/src/store.ts
function blobKey(teamId, sha2562) {
  return `blobs/${teamId}/${sha2562}`;
}
__name(blobKey, "blobKey");
function packDeployment(deployment) {
  return JSON.stringify(deployment.routing ? { v: 2, ...deployment } : deployment.files);
}
__name(packDeployment, "packDeployment");
function unpackDeployment(raw2) {
  const value = raw2;
  if (value.v === 2 && value.files) return { files: value.files, routing: value.routing ?? null };
  return { files: raw2, routing: null };
}
__name(unpackDeployment, "unpackDeployment");
var hostKey = /* @__PURE__ */ __name((hostname) => `host:${hostname}`, "hostKey");
var manifestKey = /* @__PURE__ */ __name((deploymentId) => `manifest:${deploymentId}`, "manifestKey");

// ../../packages/db/src/index.ts
function createDb(d1) {
  return drizzle(d1, { schema: schema_exports });
}
__name(createDb, "createDb");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/compose.js
var toError = /* @__PURE__ */ __name((err) => err instanceof Error ? err : new Error(typeof err === "string" ? err : void 0, { cause: err }), "toError");
var compose = /* @__PURE__ */ __name((middleware, onError, onNotFound) => {
  return (context, next) => {
    let index2 = -1;
    return dispatch(0);
    async function dispatch(i) {
      if (i <= index2) throw new Error("next() called multiple times");
      index2 = i;
      let res;
      let isError = false;
      let handler;
      if (middleware[i]) {
        handler = middleware[i][0][0];
        context.req.routeIndex = i;
      } else handler = i === middleware.length && next || void 0;
      if (handler) try {
        res = await handler(context, () => {
          const routeIndex = context.req.routeIndex;
          return dispatch(i + 1).finally(() => context.req.routeIndex = routeIndex);
        });
      } catch (err) {
        if (onError) {
          const error2 = toError(err);
          context.error = error2;
          res = await onError(error2, context);
          isError = true;
        } else throw err;
      }
      else if (context.finalized === false && onNotFound) res = await onNotFound(context);
      if (res && (context.finalized === false || isError)) context.res = res;
      return context;
    }
    __name(dispatch, "dispatch");
  };
}, "compose");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT = /* @__PURE__ */ Symbol();

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/utils/buffer.js
var bufferToFormData = /* @__PURE__ */ __name((arrayBuffer, contentType) => {
  return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
}, "bufferToFormData");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/utils/body.js
var MAX_NESTED_OBJECTS = 1e4;
var isRawRequest = /* @__PURE__ */ __name((request) => "headers" in request, "isRawRequest");
var parseBody = /* @__PURE__ */ __name(async (request, options = /* @__PURE__ */ Object.create(null)) => {
  const { all = false, dot = false } = options;
  const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
    all,
    dot
  });
  return {};
}, "parseBody");
async function parseFormData(request, options) {
  if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData) return convertFormDataToBodyData(formData, options);
  return {};
}
__name(parseFormData, "parseFormData");
function convertFormDataToBodyData(formData, options) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options.all || key.endsWith("[]"))) form[key] = value;
    else handleParsingAllValues(form, key, value);
  });
  if (options.dot) Object.entries(form).forEach(([key, value]) => {
    if (key.includes(".")) {
      handleParsingNestedValues(form, key, value, nestingState);
      delete form[key];
    }
  });
  return form;
}
__name(convertFormDataToBodyData, "convertFormDataToBodyData");
var handleParsingAllValues = /* @__PURE__ */ __name((form, key, value) => {
  if (form[key] !== void 0) {
    if (Array.isArray(form[key])) form[key].push(value);
    else form[key] = [form[key], value];
  } else if (!key.endsWith("[]")) form[key] = value;
  else form[key] = [value];
}, "handleParsingAllValues");
var handleParsingNestedValues = /* @__PURE__ */ __name((form, key, value, state) => {
  if (/(?:^|\.)(?:__proto__|constructor\.prototype)\./.test(key)) return;
  let nestedForm = form;
  const keys = key.split(".", 34);
  if (keys.length > 33) throwNestingLimitExceeded();
  keys.forEach((key2, index2) => {
    if (index2 === keys.length - 1) nestedForm[key2] = value;
    else {
      if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
        if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
        nestedForm[key2] = /* @__PURE__ */ Object.create(null);
      }
      nestedForm = nestedForm[key2];
    }
  });
}, "handleParsingNestedValues");
var throwNestingLimitExceeded = /* @__PURE__ */ __name(() => {
  throw new Error("Nesting limit exceeded");
}, "throwNestingLimitExceeded");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/utils/url.js
var splitPath = /* @__PURE__ */ __name((path) => {
  const paths = path.split("/");
  if (paths[0] === "") paths.shift();
  return paths;
}, "splitPath");
var splitRoutingPath = /* @__PURE__ */ __name((routePath) => {
  const { groups, path } = extractGroupsFromPath(routePath);
  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
}, "splitRoutingPath");
var extractGroupsFromPath = /* @__PURE__ */ __name((path) => {
  const groups = [];
  path = path.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (match2, index2) => {
    const mark = `@${index2}`;
    groups.push([mark, match2]);
    return mark;
  });
  return {
    groups,
    path
  };
}, "extractGroupsFromPath");
var replaceGroupMarks = /* @__PURE__ */ __name((paths, groups) => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];
    for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
      paths[j] = paths[j].replace(mark, groups[i][1]);
      break;
    }
  }
  return paths;
}, "replaceGroupMarks");
var patternCache = {};
var getPattern = /* @__PURE__ */ __name((label, next) => {
  if (label === "*") return "*";
  const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
  if (match2) {
    const cacheKey = `${label}#${next}`;
    if (!patternCache[cacheKey]) {
      if (match2[2]) patternCache[cacheKey] = next === "" ? [
        cacheKey,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/$)`)
      ] : next && next[0] !== ":" && next[0] !== "*" ? [
        cacheKey,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/${next})`)
      ] : [
        label,
        match2[1],
        new RegExp(`^(?:${match2[2]})$`)
      ];
      else patternCache[cacheKey] = [
        label,
        match2[1],
        true
      ];
    }
    return patternCache[cacheKey];
  }
  return null;
}, "getPattern");
var tryDecode = /* @__PURE__ */ __name((str2, decoder) => {
  try {
    return decoder(str2);
  } catch {
    return str2.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
      try {
        return decoder(match2);
      } catch {
        return match2;
      }
    });
  }
}, "tryDecode");
var decodeURIWithPreservedPercent = /* @__PURE__ */ __name((value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value), "decodeURIWithPreservedPercent");
var getPath = /* @__PURE__ */ __name((request) => {
  const url = request.url;
  const start = url.charCodeAt(0) === 47 ? 0 : url.indexOf("/", url.indexOf(":") + 4);
  let i = start;
  for (; i < url.length; i++) {
    const charCode = url.charCodeAt(i);
    if (charCode === 37) {
      const queryIndex = url.indexOf("?", i);
      const hashIndex = url.indexOf("#", i);
      const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
      const path = url.slice(start, end);
      const decoded = tryDecode(path, decodeURIWithPreservedPercent);
      if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
        const rewritten = new URL("http://localhost");
        rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
        if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
      }
      return decoded;
    } else if (charCode === 63 || charCode === 35) break;
  }
  return url.slice(start, i);
}, "getPath");
var getPathNoStrict = /* @__PURE__ */ __name((request) => {
  const result = getPath(request);
  return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
}, "getPathNoStrict");
var mergePath = /* @__PURE__ */ __name((base, sub, ...rest) => {
  if (rest.length) sub = mergePath(sub, ...rest);
  return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
}, "mergePath");
var tryDecodeURIComponent = /* @__PURE__ */ __name((str2) => str2.indexOf("%") !== -1 ? tryDecode(str2, decodeURIComponent_) : str2, "tryDecodeURIComponent");
var _decodeURI = /* @__PURE__ */ __name((value) => {
  if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
  return tryDecodeURIComponent(value);
}, "_decodeURI");
var _getQueryParam = /* @__PURE__ */ __name((url, key, multiple) => {
  const hashIndex = url.indexOf("#", 8);
  if (hashIndex !== -1) url = url.slice(0, hashIndex);
  let encoded;
  if (!multiple && key && !/[%+&=]/.test(key)) {
    const queryIndex = url.indexOf("?", 8);
    let keyIndex2 = queryIndex;
    if (keyIndex2 === -1) return;
    if (!url.startsWith(key, keyIndex2 + 1)) keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    while (keyIndex2 !== -1) {
      const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
      if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
        if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2))) break;
        if (trailingKeyCode === 61) {
          const valueIndex = keyIndex2 + key.length + 2;
          const endIndex = url.indexOf("&", valueIndex);
          return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
        }
        return "";
      }
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    }
    encoded = /[%+]/.test(url);
    if (!encoded) return;
  }
  const results = /* @__PURE__ */ Object.create(null);
  encoded ??= /[%+]/.test(url);
  let keyIndex = url.indexOf("?", 8);
  while (keyIndex !== -1) {
    const nextKeyIndex = url.indexOf("&", keyIndex + 1);
    let valueIndex = url.indexOf("=", keyIndex);
    if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
    let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
    if (encoded) name = _decodeURI(name);
    keyIndex = nextKeyIndex;
    if (name === "") continue;
    let value;
    if (valueIndex === -1) value = "";
    else {
      value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
      if (encoded) value = _decodeURI(value);
    }
    if (multiple) {
      if (!(results[name] && Array.isArray(results[name]))) results[name] = [];
      results[name].push(value);
    } else results[name] ??= value;
  }
  return key ? results[key] : results;
}, "_getQueryParam");
var getQueryParam = _getQueryParam;
var getQueryParams = /* @__PURE__ */ __name((url, key) => {
  return _getQueryParam(url, key, true);
}, "getQueryParams");
var decodeURIComponent_ = decodeURIComponent;

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/request.js
var utf8TextRegex = /^(?:text\/|application\/(?:[\w.-]+\+)?json|application\/x-www-form-urlencoded)(?!.*charset=(?!utf-?8\b))/i;
var HonoRequest = class {
  static {
    __name(this, "HonoRequest");
  }
  raw;
  #validatedData;
  #matchResult;
  routeIndex = 0;
  path;
  bodyCache = {};
  constructor(request, path = "/", matchResult = [[]]) {
    this.raw = request;
    this.path = path;
    this.#matchResult = matchResult;
  }
  param(key) {
    return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
  }
  #getDecodedParam(key) {
    const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
    const param = this.#getParamValue(paramKey);
    return param && tryDecodeURIComponent(param);
  }
  #getAllDecodedParams() {
    const decoded = {};
    const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
    for (const key of keys) {
      const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
      if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
    }
    return decoded;
  }
  #getParamValue(paramKey) {
    return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
  }
  query(key) {
    return getQueryParam(this.url, key);
  }
  queries(key) {
    return getQueryParams(this.url, key);
  }
  header(name) {
    if (name) return this.raw.headers.get(name) ?? void 0;
    const headerData = /* @__PURE__ */ Object.create(null);
    this.raw.headers.forEach((value, key) => {
      headerData[key] = value;
    });
    return headerData;
  }
  async parseBody(options) {
    return parseBody(this, options);
  }
  #cachedBody = /* @__PURE__ */ __name((key) => {
    const { bodyCache, raw: raw2 } = this;
    const cached = bodyCache[key];
    if (cached) return cached;
    const contentType = raw2.headers.get("content-type");
    if (key === "text") return bodyCache.text ??= !bodyCache.arrayBuffer && contentType && utf8TextRegex.test(contentType) ? raw2.text() : this.#cachedBody("arrayBuffer").then((buffer) => new TextDecoder().decode(buffer));
    const bytes = bodyCache.arrayBuffer ??= bodyCache.text ? bodyCache.text.then((text4) => new TextEncoder().encode(text4).buffer) : raw2.arrayBuffer();
    if (key === "arrayBuffer") return bytes;
    return bodyCache[key] ??= bytes.then((buffer) => new Response(buffer, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]());
  }, "#cachedBody");
  json() {
    return this.#cachedBody("text").then((text4) => JSON.parse(text4));
  }
  text() {
    return this.#cachedBody("text");
  }
  arrayBuffer() {
    return this.#cachedBody("arrayBuffer");
  }
  bytes() {
    return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
  }
  blob() {
    return this.#cachedBody("blob");
  }
  formData() {
    return this.#cachedBody("formData");
  }
  addValidatedData(target, data) {
    (this.#validatedData ??= {})[target] = data;
  }
  valid(target) {
    return this.#validatedData?.[target];
  }
  get url() {
    return this.raw.url;
  }
  get method() {
    return this.raw.method;
  }
  get [GET_MATCH_RESULT]() {
    return this.#matchResult;
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/utils/html.js
var HtmlEscapedCallbackPhase = {
  Stringify: 1,
  BeforeStream: 2,
  Stream: 3
};
var raw = /* @__PURE__ */ __name((value, callbacks) => {
  const escapedString = new String(value);
  escapedString.isEscaped = true;
  escapedString.callbacks = callbacks;
  return escapedString;
}, "raw");
var resolveCallback = /* @__PURE__ */ __name(async (str2, phase, preserveCallbacks, context, buffer) => {
  if (typeof str2 === "object" && !(str2 instanceof String)) {
    if (!(str2 instanceof Promise)) str2 = str2.toString();
    if (str2 instanceof Promise) str2 = await str2;
  }
  const callbacks = str2.callbacks;
  if (!callbacks?.length) return Promise.resolve(str2);
  if (buffer) buffer[0] += str2;
  else buffer = [str2];
  const resStr = Promise.all(callbacks.map((c) => c({
    phase,
    buffer,
    context
  }))).then((res) => Promise.all(res.filter(Boolean).map((str3) => resolveCallback(str3, phase, false, context, buffer))).then(() => buffer[0]));
  if (preserveCallbacks) return raw(await resStr, callbacks);
  else return resStr;
}, "resolveCallback");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/context.js
var TEXT_PLAIN = "text/plain; charset=UTF-8";
var setDefaultContentType = /* @__PURE__ */ __name((contentType, headers) => {
  return {
    "Content-Type": contentType,
    ...headers
  };
}, "setDefaultContentType");
var createResponseInstance = /* @__PURE__ */ __name((body, init) => new Response(body, init), "createResponseInstance");
var Context = class {
  static {
    __name(this, "Context");
  }
  #rawRequest;
  #req;
  errorHandler;
  env = {};
  #var;
  finalized = false;
  error;
  #status;
  #executionCtx;
  #res;
  #layout;
  #renderer;
  #notFoundHandler;
  #preparedHeaders;
  #matchResult;
  #path;
  constructor(req, options) {
    this.#rawRequest = req;
    if (options) {
      this.#executionCtx = options.executionCtx;
      this.env = options.env;
      this.#notFoundHandler = options.notFoundHandler;
      this.errorHandler = options.errorHandler;
      this.#path = options.path;
      this.#matchResult = options.matchResult;
    }
  }
  get req() {
    this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
    return this.#req;
  }
  get event() {
    if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no FetchEvent");
  }
  get executionCtx() {
    if (this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no ExecutionContext");
  }
  get res() {
    return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
  }
  set res(_res) {
    if (this.#res && _res) {
      _res = createResponseInstance(_res.body, _res);
      for (const [k, v] of this.#res.headers.entries()) {
        if (k === "content-type") continue;
        if (k === "set-cookie") {
          const cookies = this.#res.headers.getSetCookie();
          _res.headers.delete("set-cookie");
          for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
        } else _res.headers.set(k, v);
      }
    }
    this.#res = _res;
    this.finalized = true;
  }
  get render() {
    return (...args) => {
      this.#renderer ??= (content) => this.html(content);
      return this.#renderer(...args);
    };
  }
  get setLayout() {
    return (layout) => this.#layout = layout;
  }
  get getLayout() {
    return () => this.#layout;
  }
  get setRenderer() {
    return (renderer) => {
      this.#renderer = renderer;
    };
  }
  get header() {
    return (name, value, options) => {
      if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
      const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
      if (value === void 0) headers.delete(name);
      else if (options?.append) headers.append(name, value);
      else headers.set(name, value);
    };
  }
  get status() {
    return (status) => {
      this.#status = status;
    };
  }
  get set() {
    return (key, value) => {
      this.#var ??= /* @__PURE__ */ new Map();
      this.#var.set(key, value);
    };
  }
  get get() {
    return (key) => {
      return this.#var ? this.#var.get(key) : void 0;
    };
  }
  get var() {
    if (!this.#var) return {};
    return Object.fromEntries(this.#var);
  }
  #newResponse(data, arg, headers) {
    let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
    if (typeof arg === "object" && arg.headers) {
      responseHeaders ??= new Headers();
      for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
      else responseHeaders.set(key, value);
    }
    if (headers) {
      if (!responseHeaders) {
        let count = 0;
        for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
          responseHeaders = new Headers();
          break;
        }
      }
      if (responseHeaders) for (const k in headers) {
        const v = headers[k];
        if (typeof v === "string") responseHeaders.set(k, v);
        else {
          responseHeaders.delete(k);
          for (const v2 of v) responseHeaders.append(k, v2);
        }
      }
    }
    const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
    return createResponseInstance(data, {
      status,
      headers: responseHeaders ?? headers
    });
  }
  get newResponse() {
    return (...args) => this.#newResponse(...args);
  }
  get body() {
    return (data, arg, headers) => this.#newResponse(data, arg, headers);
  }
  get text() {
    return (text4, arg, headers) => {
      return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text4) : this.#newResponse(text4, arg, setDefaultContentType(TEXT_PLAIN, headers));
    };
  }
  get json() {
    return (object2, arg, headers) => {
      const body = JSON.stringify(object2);
      if (body === void 0) throw new TypeError("Value is not JSON serializable");
      return this.#newResponse(body, arg, setDefaultContentType("application/json", headers));
    };
  }
  get html() {
    return (html, arg, headers) => {
      const res = /* @__PURE__ */ __name((html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers)), "res");
      return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
    };
  }
  get redirect() {
    return (location, status) => {
      const locationString = String(location);
      this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
      return this.newResponse(null, status ?? 302);
    };
  }
  get notFound() {
    return () => {
      this.#notFoundHandler ??= () => createResponseInstance();
      return this.#notFoundHandler(this);
    };
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router.js
var METHODS = [
  "get",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "query"
];
var MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
var UnsupportedPathError = class extends Error {
  static {
    __name(this, "UnsupportedPathError");
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/utils/constants.js
var COMPOSED_HANDLER = "__COMPOSED_HANDLER";
var HANDLER_PARTS = /* @__PURE__ */ Symbol.for("hono.handlerParts");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/hono-base.js
var notFoundHandler = /* @__PURE__ */ __name((c) => {
  return c.text("404 Not Found", 404);
}, "notFoundHandler");
var errorHandler = /* @__PURE__ */ __name((err, c) => {
  if ("getResponse" in err) {
    const res = err.getResponse();
    return c.newResponse(res.body, res);
  }
  console.error(err);
  return c.text("Internal Server Error", 500);
}, "errorHandler");
var Hono = class Hono2 {
  static {
    __name(this, "Hono");
  }
  get;
  post;
  put;
  delete;
  options;
  patch;
  query;
  all;
  on;
  use;
  router;
  getPath;
  _basePath = "/";
  #path = "/";
  routes = [];
  constructor(options = {}) {
    [...METHODS, "all"].forEach((method) => {
      this[method] = (args1, ...args) => {
        const methodName = method.toUpperCase();
        if (typeof args1 === "string") this.#path = args1;
        else this.#addRoute(methodName, this.#path, args1);
        args.forEach((handler) => {
          this.#addRoute(methodName, this.#path, handler);
        });
        return this;
      };
    });
    this.on = (method, path, ...handlers) => {
      for (const p of [path].flat()) {
        this.#path = p;
        for (const m of [method].flat()) {
          const methodName = m.toUpperCase();
          for (const handler of handlers) this.#addRoute(methodName, this.#path, handler);
        }
      }
      return this;
    };
    this.use = (arg1, ...handlers) => {
      if (typeof arg1 === "string") this.#path = arg1;
      else {
        this.#path = "*";
        handlers.unshift(arg1);
      }
      handlers.forEach((handler) => {
        this.#addRoute("ALL", this.#path, handler);
      });
      return this;
    };
    const { strict, ...optionsWithoutStrict } = options;
    Object.assign(this, optionsWithoutStrict);
    this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
  }
  #clone() {
    const clone = new Hono2({
      router: this.router,
      getPath: this.getPath
    });
    clone.errorHandler = this.errorHandler;
    clone.#notFoundHandler = this.#notFoundHandler;
    clone.routes = this.routes;
    return clone;
  }
  #notFoundHandler = notFoundHandler;
  errorHandler = errorHandler;
  route(path, app) {
    const subApp = this.basePath(path);
    app.routes.map((r) => {
      let handler;
      if (app.errorHandler === errorHandler) handler = r.handler;
      else {
        handler = /* @__PURE__ */ __name(async (c, next) => {
          const writable = c;
          const outer = c.errorHandler;
          writable.errorHandler = app.errorHandler;
          try {
            return (await compose([], app.errorHandler)(c, () => r.handler(c, next))).res;
          } finally {
            writable.errorHandler = outer;
          }
        }, "handler");
        handler[COMPOSED_HANDLER] = r.handler;
      }
      subApp.#addRoute(r.method, r.path, handler, r.basePath);
    });
    return this;
  }
  basePath(path) {
    const subApp = this.#clone();
    subApp._basePath = mergePath(this._basePath, path);
    return subApp;
  }
  onError = /* @__PURE__ */ __name((handler) => {
    this.errorHandler = handler;
    return this;
  }, "onError");
  notFound = /* @__PURE__ */ __name((handler) => {
    this.#notFoundHandler = handler;
    return this;
  }, "notFound");
  #addRoute(method, path, handler, baseRoutePath) {
    const parts = handler[HANDLER_PARTS];
    if (parts) {
      parts.forEach((part) => this.#addRoute(method, path, part, baseRoutePath));
      return;
    }
    path = mergePath(this._basePath, path);
    const r = {
      basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
      path,
      method,
      handler
    };
    this.router.add(method, path, [handler, r]);
    this.routes.push(r);
  }
  #handleError(err, c) {
    const error2 = toError(err);
    c.error = error2;
    return this.errorHandler(error2, c);
  }
  #dispatch(request, executionCtx, env, method) {
    if (method === "HEAD") return (async () => {
      const res = await this.#dispatch(request, executionCtx, env, "GET");
      const headRes = new Response(null, res);
      res.body?.cancel().catch(() => {
      });
      return headRes;
    })();
    const path = this.getPath(request, { env });
    const matchResult = this.router.match(method, path);
    const c = new Context(request, {
      path,
      matchResult,
      env,
      executionCtx,
      notFoundHandler: this.#notFoundHandler,
      errorHandler: this.errorHandler
    });
    if (matchResult[0].length === 1) {
      let res;
      try {
        res = matchResult[0][0][0][0](c, async () => {
          c.res = await this.#notFoundHandler(c);
        });
      } catch (err) {
        return this.#handleError(err, c);
      }
      return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
    }
    const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
    return (async () => {
      try {
        const context = await composed(c);
        if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
        return context.res;
      } catch (err) {
        return this.#handleError(err, c);
      }
    })();
  }
  fetch = /* @__PURE__ */ __name((request, ...rest) => {
    return this.#dispatch(request, rest[1], rest[0], request.method);
  }, "fetch");
  request = /* @__PURE__ */ __name((input, requestInit, Env, executionCtx) => {
    if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
    input = input.toString();
    return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
  }, "request");
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/utils.js
var createNullObject = /* @__PURE__ */ __name(() => /* @__PURE__ */ Object.create(null), "createNullObject");
var hasProtoParam = /* @__PURE__ */ __name((path) => /\/:__proto__(?!\w)/.test(path), "hasProtoParam");
var checkOptionalParameter = /* @__PURE__ */ __name((path) => {
  if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
  const segments = path.split("/");
  const results = [];
  let basePath = "";
  segments.forEach((segment) => {
    if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
    else if (/\:/.test(segment)) {
      if (segment.charCodeAt(segment.length - 1) === 63) {
        if (basePath.endsWith("*")) throw new UnsupportedPathError(path);
        if (results.length === 0 && basePath === "") results.push("/");
        else results.push(basePath);
        const optionalSegment = segment.slice(0, -1);
        basePath += "/" + optionalSegment;
        results.push(basePath);
      } else basePath += "/" + segment;
    }
  });
  return results.filter((v, i, a) => a.indexOf(v) === i);
}, "checkOptionalParameter");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/reg-exp-router/matcher.js
var emptyParam = [];
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = /* @__PURE__ */ __name(((method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch) return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3) return [[], emptyParam];
    const index2 = match3.indexOf("", 1);
    return [matcher[1][index2], match3];
  }), "match");
  this.match = match2;
  return match2(method, path);
}
__name(match, "match");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/reg-exp-router/node.js
var LABEL_REG_EXP_STR = "[^/]+";
var ONLY_WILDCARD_REG_EXP_STR = "[^]*";
var PREFIXED_WILDCARD_REG_EXP_STR = "[^/]*";
var TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
var PATH_ERROR = /* @__PURE__ */ Symbol();
var regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
function compareKey(a, b) {
  if (a.length === 1) return b.length === 1 ? a < b ? -1 : 1 : -1;
  if (b.length === 1) return 1;
  if (a === "[^]*" || a === "(?:|/[^]*)") return b === "[^]*" ? -1 : 1;
  else if (b === "[^]*" || b === "(?:|/[^]*)") return -1;
  if (a === "[^/]+") return 1;
  else if (b === "[^/]+") return -1;
  return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
__name(compareKey, "compareKey");
var Node = class Node2 {
  static {
    __name(this, "Node");
  }
  #index;
  #varIndex;
  #children = createNullObject();
  insert(tokens, index2, paramMap, context, keys) {
    let node = this;
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i];
      const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
        "",
        "",
        ONLY_WILDCARD_REG_EXP_STR
      ] : tokens[i + 1][0] !== "/" ? null : tokens[i - 1] === "/" ? [
        "",
        "",
        LABEL_REG_EXP_STR
      ] : [
        "",
        "",
        PREFIXED_WILDCARD_REG_EXP_STR
      ] : null : token === "/*" ? [
        "",
        "",
        TAIL_WILDCARD_REG_EXP_STR
      ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      let nextNode;
      if (pattern) {
        const name = pattern[1];
        let regexpStr = pattern[2] || "[^/]+";
        if (name && pattern[2]) {
          if (regexpStr.startsWith("^")) throw PATH_ERROR;
          if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
          regexpStr = regexpStr.replace(/^\((?!\?)(?=[^)]+\)$)/, "(?:");
          if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
        }
        keys.push(regexpStr);
        nextNode = node.#children[regexpStr];
        if (!nextNode) {
          if (regexpStr !== "[^]*" && (regexpStr !== "(?:|/[^]*)" || node.#children["[^/]*"])) {
            for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && (k !== "(?:|/[^]*)" || regexpStr === "[^/]*")) throw PATH_ERROR;
          }
          nextNode = node.#children[regexpStr] = new Node2();
        }
        if (name !== "") {
          nextNode.#varIndex ??= context.varIndex++;
          paramMap.push([name, nextNode.#varIndex]);
        }
      } else {
        keys.push(token);
        nextNode = node.#children[token];
        if (!nextNode) {
          for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          nextNode = node.#children[token] = new Node2();
        }
      }
      node = nextNode;
    }
    if (node.#index !== void 0) throw PATH_ERROR;
    node.#index = index2;
  }
  buildRegExpStr() {
    const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
      const c = this.#children[k];
      const childStr = c.buildRegExpStr();
      return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
    }).filter(Boolean);
    if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
    if (strList.length === 0) return "";
    if (strList.length === 1) return strList[0];
    return "(?:" + strList.join("|") + ")";
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie = class {
  static {
    __name(this, "Trie");
  }
  #context = { varIndex: 0 };
  #root = new Node();
  #index = 0;
  paths = createNullObject();
  insert(path, isStatic) {
    const keys = [];
    if (isStatic) {
      this.#root.insert(path.split(""), -1, [], this.#context, keys);
      this.paths[path] = [
        -1,
        [],
        keys
      ];
      return;
    }
    const paramAssoc = [];
    const groups = [];
    let markedPath = path;
    for (let i = 0; ; ) {
      let replaced = false;
      markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
        const mark = `@\\${i}`;
        groups[i] = [mark, m];
        i++;
        replaced = true;
        return mark;
      });
      if (!replaced) break;
    }
    const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const [mark] = groups[i];
      for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
        tokens[j] = tokens[j].replace(mark, groups[i][1]);
        break;
      }
    }
    this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
    this.paths[path] = [
      this.#index++,
      paramAssoc,
      keys
    ];
  }
  buildRegExp() {
    let regexp = this.#root.buildRegExpStr();
    if (regexp === "") return [
      /^$/,
      [],
      []
    ];
    let captureIndex = 0;
    const indexReplacementMap = [];
    const paramReplacementMap = [];
    regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
      if (handlerIndex !== void 0) {
        indexReplacementMap[++captureIndex] = Number(handlerIndex);
        return "$()";
      }
      if (paramIndex !== void 0) {
        paramReplacementMap[Number(paramIndex)] = ++captureIndex;
        return "";
      }
      return "";
    });
    return [
      new RegExp(`^${regexp}`),
      indexReplacementMap,
      paramReplacementMap
    ];
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
__name(endsWithWildcard, "endsWithWildcard");
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return i === last - 1 && wildcard[i] === "[^/]*" && target.length === i;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
__name(covers, "covers");
var RegExpRouter = class {
  static {
    __name(this, "RegExpRouter");
  }
  name = "RegExpRouter";
  #handlers;
  #tries;
  constructor() {
    this.#handlers = { ["ALL"]: [] };
    this.#tries = { ["ALL"]: new Trie() };
  }
  #insertPath(method, path) {
    try {
      this.#tries[method].insert(path, !/\*|\/:/.test(path));
    } catch (e) {
      throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
    }
  }
  add(method, path, handler) {
    const handlers = this.#handlers;
    if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    if (hasProtoParam(path)) throw new UnsupportedPathError(path);
    const tries = this.#tries;
    if (!handlers[method]) {
      tries[method] = new Trie();
      handlers[method] = [...handlers["ALL"]];
      for (const p in tries["ALL"].paths) this.#insertPath(method, p);
    }
    if (path === "/*") path = "*";
    const methods = method === "ALL" ? Object.keys(handlers) : [method];
    const paths = checkOptionalParameter(path) || [path];
    for (const path2 of paths) for (const m of methods) {
      if (!tries[m].paths[path2]) this.#insertPath(m, path2);
      handlers[m].push([handler, path2]);
    }
  }
  match = match;
  buildAllMatchers() {
    const matchers = createNullObject();
    for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
    this.#handlers = this.#tries = void 0;
    return matchers;
  }
  #buildMatcher(method) {
    const handlers = this.#handlers[method];
    const trie = this.#tries[method];
    const staticMap = createNullObject();
    const handlerData = [];
    const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
    const own = createNullObject();
    const entries = handlers.map(([h, p], i) => {
      (own[p] ??= []).push(i);
      return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
        map[key] = paramReplacementMap[varIndex];
        return map;
      }, createNullObject())];
    });
    const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
    for (const path in trie.paths) {
      const [index2, , keys] = trie.paths[path];
      const indexes = [...own[path]];
      for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
      const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
      if (index2 === -1) {
        const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
        staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
      } else handlerData[index2] = data;
    }
    return [
      regexp,
      indexReplacementMap.map((i) => handlerData[i]),
      staticMap
    ];
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/smart-router/router.js
var SmartRouter = class {
  static {
    __name(this, "SmartRouter");
  }
  name = "SmartRouter";
  #routers = [];
  #routes = [];
  constructor(init) {
    this.#routers = init.routers;
  }
  add(method, path, handler) {
    if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    this.#routes.push([
      method,
      path,
      handler
    ]);
  }
  match(method, path) {
    if (!this.#routes) throw new Error("Fatal error");
    const routers = this.#routers;
    const routes = this.#routes;
    const len = routers.length;
    let i = 0;
    let res;
    for (; i < len; i++) {
      const router = routers[i];
      try {
        for (let i2 = 0, len2 = routes.length; i2 < len2; i2++) router.add(...routes[i2]);
        res = router.match(method, path);
      } catch (e) {
        if (e instanceof UnsupportedPathError) continue;
        throw e;
      }
      this.match = router.match.bind(router);
      this.#routers = [router];
      this.#routes = void 0;
      break;
    }
    if (i === len) throw new Error("Fatal error");
    this.name = `SmartRouter + ${this.activeRouter.name}`;
    return res;
  }
  get activeRouter() {
    if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
    return this.#routers[0];
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/trie-router/node.js
var emptyParams = createNullObject();
var order = 0;
var Node3 = class Node4 {
  static {
    __name(this, "Node");
  }
  #methods = [];
  #children = createNullObject();
  #patterns = [];
  #pattern;
  #params = emptyParams;
  insert(method, path, handler) {
    let curNode = this;
    const parts = splitRoutingPath(path);
    const possibleKeys = /* @__PURE__ */ new Set();
    let i = 0;
    for (const p of parts) {
      const nextP = parts[++i];
      const pattern = getPattern(p, nextP) || (p && p.indexOf("*") === p.length - 1 ? p : null);
      const isParam = Array.isArray(pattern);
      const key = isParam ? pattern[0] : pattern || p;
      const child = curNode.#children[key] ||= new Node4();
      if (pattern && !child.#pattern) {
        child.#pattern = pattern;
        curNode.#patterns.push(child);
      }
      curNode = child;
      if (isParam) possibleKeys.add(pattern[1]);
    }
    const methodMap = createNullObject();
    methodMap[method] = {
      handler,
      possibleKeys: [...possibleKeys],
      score: ++order
    };
    curNode.#methods.push(methodMap);
  }
  #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
    for (let i = 0, len = node.#methods.length; i < len; i++) {
      const m = node.#methods[i];
      const handlerSet = m[method] || m["ALL"];
      if (handlerSet) {
        handlerSet.params = createNullObject();
        handlerSets.push(handlerSet);
        for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
          const key = handlerSet.possibleKeys[i2];
          handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
        }
      }
    }
  }
  search(method, path) {
    const handlerSets = [];
    this.#params = emptyParams;
    let curNodes = [this];
    const parts = splitPath(path);
    const curNodesQueue = [];
    const len = parts.length;
    let partOffsets = null;
    for (let i = 0; i < len; i++) {
      const part = parts[i];
      const isLast = i === len - 1;
      const tempNodes = [];
      for (let j = 0, len2 = curNodes.length; j < len2; j++) {
        const node = curNodes[j];
        const nextNode = node.#children[part];
        if (nextNode && nextNode.#pattern === void 0) {
          nextNode.#params = node.#params;
          if (isLast) {
            if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
            this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
          } else tempNodes.push(nextNode);
        }
        for (const child of node.#patterns) {
          const pattern = child.#pattern;
          const params = node.#params === emptyParams ? {} : { ...node.#params };
          if (typeof pattern === "string") {
            if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
              this.#pushHandlerSets(handlerSets, child, method, node.#params);
              if (pattern !== "*" || part !== "") {
                if (isLast && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params);
                child.#params = params;
                tempNodes.push(child);
              }
            }
            continue;
          }
          const [, name, matcher] = pattern;
          if (!part && matcher === true) continue;
          if (matcher !== true) {
            if (!partOffsets) {
              partOffsets = [];
              let offset = path[0] === "/" ? 1 : 0;
              for (let p = 0; p < len; p++) {
                partOffsets[p] = offset;
                offset += parts[p].length + 1;
              }
            }
            const restPathString = path.slice(partOffsets[i]);
            const m = matcher.exec(restPathString);
            if (m) {
              if (!Object.hasOwn(params, name)) params[name] = m[0];
              this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
              if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
              for (const _ in child.#children) {
                child.#params = params;
                const componentCount = m[0].match(/\//g)?.length ?? 0;
                (curNodesQueue[componentCount] ||= []).push(child);
                break;
              }
              continue;
            }
          }
          if (matcher === true || matcher.test(part)) {
            if (!Object.hasOwn(params, name)) params[name] = part;
            if (isLast) {
              this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
              if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
            } else {
              child.#params = params;
              tempNodes.push(child);
            }
          }
        }
      }
      const shifted = curNodesQueue.shift();
      curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
    }
    if (handlerSets[1]) handlerSets.sort((a, b) => {
      return a.score - b.score;
    });
    return [handlerSets.map(({ handler, params }) => [handler, params])];
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/router/trie-router/router.js
var TrieRouter = class {
  static {
    __name(this, "TrieRouter");
  }
  name = "TrieRouter";
  #node = new Node3();
  add(method, path, handler) {
    if (hasProtoParam(path)) throw new UnsupportedPathError(path);
    for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler);
  }
  match(method, path) {
    return this.#node.search(method, path);
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/hono.js
var Hono3 = class extends Hono {
  static {
    __name(this, "Hono");
  }
  constructor(options = {}) {
    super(options);
    this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
  }
};

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/utils/cookie.js
var validCookieNameRegEx = /^[\w!#$%&'*.^`|~+-]+$/;
var relaxedCookieNameRegEx = /^[!#-:<>-[\]-~]+$/;
var validCookieValueRegEx = /^[ !#-:<-[\]-~]*$/;
var trimCookieWhitespace = /* @__PURE__ */ __name((value) => {
  let start = 0;
  let end = value.length;
  while (start < end) {
    const charCode = value.charCodeAt(start);
    if (charCode !== 32 && charCode !== 9) break;
    start++;
  }
  while (end > start) {
    const charCode = value.charCodeAt(end - 1);
    if (charCode !== 32 && charCode !== 9) break;
    end--;
  }
  return start === 0 && end === value.length ? value : value.slice(start, end);
}, "trimCookieWhitespace");
var parse = /* @__PURE__ */ __name((cookie, name) => {
  if (name && cookie.indexOf(name) === -1) return {};
  const pairs = cookie.split(";");
  const parsedCookie = /* @__PURE__ */ Object.create(null);
  for (const pairStr of pairs) {
    const valueStartPos = pairStr.indexOf("=");
    if (valueStartPos === -1) continue;
    const cookieName = trimCookieWhitespace(pairStr.substring(0, valueStartPos));
    if (name && name !== cookieName || !relaxedCookieNameRegEx.test(cookieName) || cookieName in parsedCookie) continue;
    let cookieValue = trimCookieWhitespace(pairStr.substring(valueStartPos + 1));
    if (cookieValue.length >= 2 && cookieValue.startsWith('"') && cookieValue.endsWith('"')) cookieValue = cookieValue.slice(1, -1);
    if (validCookieValueRegEx.test(cookieValue)) {
      parsedCookie[cookieName] = tryDecodeURIComponent(cookieValue);
      if (name) break;
    }
  }
  return parsedCookie;
}, "parse");
var _serialize = /* @__PURE__ */ __name((name, value, opt = {}) => {
  if (!validCookieNameRegEx.test(name)) throw new Error("Invalid cookie name");
  let cookie = `${name}=${value}`;
  if (/^__secure-/i.test(name) && !opt.secure) throw new Error("__Secure- Cookie must have Secure attributes");
  if (/^__host-/i.test(name)) {
    if (!opt.secure) throw new Error("__Host- Cookie must have Secure attributes");
    if (opt.path !== "/") throw new Error('__Host- Cookie must have Path attributes with "/"');
    if (opt.domain) throw new Error("__Host- Cookie must not have Domain attributes");
  }
  for (const key of [
    "domain",
    "path",
    "sameSite",
    "priority"
  ]) if (opt[key] && /[;\r\n]/.test(opt[key])) throw new Error(`${key} must not contain ";", "\\r", or "\\n"`);
  if (opt && typeof opt.maxAge === "number" && opt.maxAge >= 0) {
    if (opt.maxAge > 3456e4) throw new Error("Cookies Max-Age SHOULD NOT be greater than 400 days (34560000 seconds) in duration.");
    cookie += `; Max-Age=${opt.maxAge | 0}`;
  }
  if (opt.domain && opt.prefix !== "host") cookie += `; Domain=${opt.domain}`;
  if (opt.path) cookie += `; Path=${opt.path}`;
  if (opt.expires) {
    if (opt.expires.getTime() - Date.now() > 3456e7) throw new Error("Cookies Expires SHOULD NOT be greater than 400 days (34560000 seconds) in the future.");
    cookie += `; Expires=${opt.expires.toUTCString()}`;
  }
  if (opt.httpOnly) cookie += "; HttpOnly";
  if (opt.secure) cookie += "; Secure";
  if (opt.sameSite) cookie += `; SameSite=${opt.sameSite.charAt(0).toUpperCase() + opt.sameSite.slice(1)}`;
  if (opt.priority) cookie += `; Priority=${opt.priority.charAt(0).toUpperCase() + opt.priority.slice(1)}`;
  if (opt.partitioned) {
    if (!opt.secure) throw new Error("Partitioned Cookie must have Secure attributes");
    cookie += "; Partitioned";
  }
  return cookie;
}, "_serialize");
var serialize = /* @__PURE__ */ __name((name, value, opt) => {
  value = encodeURIComponent(value);
  return _serialize(name, value, opt);
}, "serialize");

// ../../node_modules/.pnpm/hono@5.0.7/node_modules/hono/dist/helper/cookie/index.js
var getCookie = /* @__PURE__ */ __name((c, key, prefix) => {
  const cookie = c.req.raw.headers.get("Cookie");
  if (typeof key === "string") {
    if (!cookie) return;
    let finalKey = key;
    if (prefix === "secure") finalKey = "__Secure-" + key;
    else if (prefix === "host") finalKey = "__Host-" + key;
    return parse(cookie, finalKey)[finalKey];
  }
  if (!cookie) return {};
  return parse(cookie);
}, "getCookie");
var generateCookie = /* @__PURE__ */ __name((name, value, opt) => {
  let cookie;
  if (opt?.prefix === "secure") cookie = serialize("__Secure-" + name, value, {
    path: "/",
    ...opt,
    secure: true
  });
  else if (opt?.prefix === "host") cookie = serialize("__Host-" + name, value, {
    ...opt,
    path: "/",
    secure: true,
    domain: void 0
  });
  else cookie = serialize(name, value, {
    path: "/",
    ...opt
  });
  return cookie;
}, "generateCookie");
var setCookie = /* @__PURE__ */ __name((c, name, value, opt) => {
  const cookie = generateCookie(name, value, opt);
  c.header("Set-Cookie", cookie, { append: true });
}, "setCookie");
var deleteCookie = /* @__PURE__ */ __name((c, name, opt) => {
  const deletedCookie = getCookie(c, name, opt?.prefix);
  setCookie(c, name, "", {
    ...opt,
    maxAge: 0
  });
  return deletedCookie;
}, "deleteCookie");

// ../api/src/placeholders.ts
var EXAMPLE_VALUES = /* @__PURE__ */ new Set(["change-me-to-a-long-random-string", "dev-only-env-key-change-me-0123456789abcdef"]);
function isPlaceholderSecret(value) {
  const lower = value.trim().toLowerCase();
  return EXAMPLE_VALUES.has(lower) || /^(change-?me|changeme|dev-only|example|placeholder|your-)/.test(lower);
}
__name(isPlaceholderSecret, "isPlaceholderSecret");
function isLocalRequest(url) {
  const { hostname } = new URL(url);
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "[::1]";
}
__name(isLocalRequest, "isLocalRequest");
function usableSecret(value, requestUrl) {
  if (!value) return void 0;
  if (isPlaceholderSecret(value) && !isLocalRequest(requestUrl)) return void 0;
  return value;
}
__name(usableSecret, "usableSecret");

// ../api/src/util.ts
var ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
function randomId(length = 16) {
  let out = "";
  while (out.length < length) {
    const bytes = crypto.getRandomValues(new Uint8Array(length * 2));
    for (const b of bytes) {
      if (b < 252 && out.length < length) out += ALPHABET[b % 36];
    }
  }
  return out;
}
__name(randomId, "randomId");
function randomToken(bytes = 32) {
  return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}
__name(randomToken, "randomToken");
function toHex(bytes) {
  let out = "";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}
__name(toHex, "toHex");
async function sha256Hex(data) {
  const input = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", input)));
}
__name(sha256Hex, "sha256Hex");
async function secretsEqual(a, b) {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}
__name(secretsEqual, "secretsEqual");
function chunk(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
__name(chunk, "chunk");
var HttpError = class extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
  status;
  details;
  static {
    __name(this, "HttpError");
  }
};

// ../api/src/auth.ts
var SESSION_COOKIE = "virga_session";
var STATE_COOKIE = "virga_oauth_state";
var SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1e3;
var TOKEN_PREFIX = "vrg_";
var DEFAULT_TEAM_SLUG = "default";
async function ensureDefaultTeam(db) {
  const existing = await db.query.teams.findFirst({ where: eq(teams.slug, DEFAULT_TEAM_SLUG) });
  if (existing) return existing.id;
  await db.insert(teams).values({ id: randomId(), slug: DEFAULT_TEAM_SLUG, name: "Default", createdAt: Date.now() }).onConflictDoNothing();
  const created = await db.query.teams.findFirst({ where: eq(teams.slug, DEFAULT_TEAM_SLUG) });
  return created.id;
}
__name(ensureDefaultTeam, "ensureDefaultTeam");
async function authenticate(c) {
  const db = c.get("db");
  const header = c.req.header("authorization");
  if (header?.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    if (token.startsWith(TOKEN_PREFIX)) {
      const row = await db.query.apiTokens.findFirst({
        where: eq(apiTokens.tokenHash, await sha256Hex(token))
      });
      if (!row) return null;
      const now = Date.now();
      if (row.expiresAt && row.expiresAt < now) return null;
      if (!row.lastUsedAt || now - row.lastUsedAt > 60 * 60 * 1e3) {
        await db.update(apiTokens).set({ lastUsedAt: now }).where(eq(apiTokens.id, row.id));
      }
      return {
        teamId: row.teamId,
        userId: row.userId,
        via: "token",
        ...row.scopeProjectId ? {
          scopeProjectId: row.scopeProjectId,
          scopeRepo: row.scopeRepo ?? void 0,
          scopePreviewOnly: row.scopePreviewOnly ?? false
        } : {}
      };
    }
    const bootstrap = usableSecret(c.env.VIRGA_BOOTSTRAP_TOKEN, c.req.url);
    if (bootstrap && bootstrap.length >= 16 && await secretsEqual(token, bootstrap)) {
      return { teamId: await ensureDefaultTeam(db), userId: null, via: "bootstrap" };
    }
    return null;
  }
  const cookie = getCookie(c, SESSION_COOKIE);
  if (!cookie) return null;
  if (c.req.method !== "GET" && c.req.method !== "HEAD") {
    if (c.req.header("origin") !== new URL(c.req.url).origin) {
      throw new HttpError(403, "Cross-origin request refused.");
    }
  }
  const session = await db.query.sessions.findFirst({
    where: and(eq(sessions.id, await sha256Hex(cookie)), gt(sessions.expiresAt, Date.now()))
  });
  if (!session) return null;
  const membership = await db.query.teamMembers.findFirst({
    where: eq(teamMembers.userId, session.userId),
    orderBy: teamMembers.createdAt
  });
  if (!membership) return null;
  return { teamId: membership.teamId, userId: session.userId, via: "session" };
}
__name(authenticate, "authenticate");
var SCOPED_ALLOWED = [
  ["POST", /^\/v1\/deployments$/],
  ["POST", /^\/v1\/deployments\/[^/]+\/finalize$/],
  ["GET", /^\/v1\/deployments\/[^/]+$/],
  ["PUT", /^\/v1\/blobs\/[^/]+$/],
  ["GET", /^\/v1\/projects\/[^/]+$/],
  // A build needs its variables. A preview-only token is not given production's.
  ["GET", /^\/v1\/projects\/[^/]+\/env$/],
  ["GET", /^\/v1\/me$/]
];
var requireAuth = /* @__PURE__ */ __name(async (c, next) => {
  const principal = await authenticate(c);
  if (!principal) throw new HttpError(401, "Not signed in, or the token is not valid.");
  if (principal.scopeProjectId) {
    const path = new URL(c.req.url).pathname;
    if (!SCOPED_ALLOWED.some(([method, pattern]) => method === c.req.method && pattern.test(path))) {
      throw new HttpError(403, "This token can only deploy to its own project.");
    }
  }
  c.set("principal", principal);
  await next();
}, "requireAuth");
var authRoutes = new Hono3();
authRoutes.get("/github", (c) => {
  if (!c.env.GITHUB_CLIENT_ID || !c.env.GITHUB_CLIENT_SECRET) {
    throw new HttpError(501, "GitHub sign-in is not configured on this server.");
  }
  const url = new URL(c.req.url);
  const state = randomToken(16);
  setCookie(c, STATE_COOKIE, state, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "Lax",
    path: "/v1/auth",
    maxAge: 600
  });
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", c.env.GITHUB_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", `${url.origin}/v1/auth/github/callback`);
  authorize.searchParams.set("scope", "read:user");
  authorize.searchParams.set("state", state);
  return c.redirect(authorize.toString());
});
authRoutes.get("/github/callback", async (c) => {
  if (!c.env.GITHUB_CLIENT_ID || !c.env.GITHUB_CLIENT_SECRET) {
    throw new HttpError(501, "GitHub sign-in is not configured on this server.");
  }
  const url = new URL(c.req.url);
  const code = c.req.query("code");
  const state = c.req.query("state");
  const expected = getCookie(c, STATE_COOKIE);
  deleteCookie(c, STATE_COOKIE, { path: "/v1/auth" });
  if (!code || !state || !expected || !await secretsEqual(state, expected)) {
    throw new HttpError(400, "Sign-in could not be verified. Please try again.");
  }
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      client_id: c.env.GITHUB_CLIENT_ID,
      client_secret: c.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${url.origin}/v1/auth/github/callback`
    })
  });
  const tokenBody = await tokenRes.json().catch(() => null);
  if (!tokenRes.ok || !tokenBody?.access_token) throw new HttpError(502, "GitHub refused the sign-in.");
  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      authorization: `Bearer ${tokenBody.access_token}`,
      accept: "application/vnd.github+json",
      "user-agent": "virga"
    }
  });
  const gh = await userRes.json().catch(() => null);
  if (!userRes.ok || typeof gh?.id !== "number" || typeof gh.login !== "string") {
    throw new HttpError(502, "Could not read the GitHub profile.");
  }
  const db = c.get("db");
  const userId = await upsertUserAndMembership(db, c.env.ALLOW_SIGNUPS === "true", {
    githubId: gh.id,
    login: gh.login,
    name: gh.name ?? null,
    avatarUrl: gh.avatar_url ?? null
  });
  const sessionToken = randomToken();
  const now = Date.now();
  await db.insert(sessions).values({
    id: await sha256Hex(sessionToken),
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS
  });
  setCookie(c, SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "Lax",
    path: "/",
    maxAge: SESSION_TTL_MS / 1e3
  });
  return c.redirect("/");
});
authRoutes.post("/logout", async (c) => {
  const cookie = getCookie(c, SESSION_COOKIE);
  if (cookie) {
    await c.get("db").delete(sessions).where(eq(sessions.id, await sha256Hex(cookie)));
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
  }
  return c.json({ ok: true });
});
async function upsertUserAndMembership(db, allowSignups, profile) {
  const existing = await db.query.users.findFirst({ where: eq(users.githubId, profile.githubId) });
  if (existing) {
    await db.update(users).set({ login: profile.login, name: profile.name, avatarUrl: profile.avatarUrl }).where(eq(users.id, existing.id));
    return existing.id;
  }
  const defaultTeamId = await ensureDefaultTeam(db);
  const hasOwner = await db.query.teamMembers.findFirst({ where: eq(teamMembers.teamId, defaultTeamId) });
  if (hasOwner && !allowSignups) {
    throw new HttpError(403, "Sign-ups are closed on this server. Ask its owner for access.");
  }
  const now = Date.now();
  const userId = randomId();
  let teamId = defaultTeamId;
  if (hasOwner) {
    teamId = randomId();
    await db.insert(teams).values({ id: teamId, slug: `u-${userId}`, name: profile.login, createdAt: now });
  }
  await db.insert(users).values({ id: userId, ...profile, createdAt: now });
  await db.insert(teamMembers).values({ teamId, userId, role: "owner", createdAt: now });
  return userId;
}
__name(upsertUserAndMembership, "upsertUserAndMembership");
var tokenRoutes = new Hono3();
tokenRoutes.get("/", async (c) => {
  const rows = await c.get("db").query.apiTokens.findMany({
    // Short-lived tokens issued to GitHub Actions come and go; they are not listed.
    where: and(eq(apiTokens.teamId, c.get("principal").teamId), isNull(apiTokens.expiresAt)),
    columns: { id: true, name: true, createdAt: true, lastUsedAt: true },
    orderBy: apiTokens.createdAt
  });
  return c.json({ tokens: rows });
});
tokenRoutes.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (name.length === 0 || name.length > 80) throw new HttpError(400, "A token needs a name of 1 to 80 characters.");
  const principal = c.get("principal");
  const token = TOKEN_PREFIX + randomToken();
  const row = {
    id: randomId(),
    teamId: principal.teamId,
    userId: principal.userId,
    name,
    tokenHash: await sha256Hex(token),
    createdAt: Date.now()
  };
  await c.get("db").insert(apiTokens).values(row);
  return c.json({ token, id: row.id, name: row.name, createdAt: row.createdAt }, 201);
});
tokenRoutes.delete("/:id", async (c) => {
  const deleted = await c.get("db").delete(apiTokens).where(and(eq(apiTokens.id, c.req.param("id")), eq(apiTokens.teamId, c.get("principal").teamId))).returning({ id: apiTokens.id });
  if (deleted.length === 0) throw new HttpError(404, "Token not found.");
  return c.json({ ok: true });
});

// ../../packages/config/src/env.ts
var ENV_TARGETS = ["production", "preview", "development"];
var MAX_ENV_KEY_LENGTH = 256;
var MAX_ENV_VALUE_BYTES = 64 * 1024;
var MAX_ENV_VARS_PER_PROJECT = 1e3;
var ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
function isEnvTarget(value) {
  return typeof value === "string" && ENV_TARGETS.includes(value);
}
__name(isEnvTarget, "isEnvTarget");
function validateEnvKey(key) {
  if (typeof key !== "string" || key.length === 0) return "A variable needs a name.";
  if (key.length > MAX_ENV_KEY_LENGTH) return `A variable name may be at most ${MAX_ENV_KEY_LENGTH} characters.`;
  if (!ENV_KEY.test(key))
    return "A variable name may hold letters, digits and underscores, and may not start with a digit.";
  return null;
}
__name(validateEnvKey, "validateEnvKey");
function validateEnvValue(value) {
  if (typeof value !== "string") return "A variable needs a value (it may be empty).";
  if (utf8Length(value) > MAX_ENV_VALUE_BYTES) {
    return `A value may be at most ${MAX_ENV_VALUE_BYTES / 1024} kB.`;
  }
  if (value.includes("\0")) return "A value may not contain a null character.";
  return null;
}
__name(validateEnvValue, "validateEnvValue");
function utf8Length(text4) {
  let bytes = 0;
  for (const ch of text4) {
    const code = ch.codePointAt(0) ?? 0;
    bytes += code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
  }
  return bytes;
}
__name(utf8Length, "utf8Length");

// ../../packages/config/src/routing.ts
var MAX_ROUTING_RULES = 1024;
var MAX_SOURCE_LENGTH = 4096;
var MAX_CONDITIONS_PER_RULE = 16;
var MAX_DESTINATION_LENGTH = 4096;
var REDIRECT_STATUSES = /* @__PURE__ */ new Set([301, 302, 303, 307, 308]);
var FORBIDDEN_HEADERS = /* @__PURE__ */ new Set(["content-length", "content-encoding", "transfer-encoding", "connection", "etag"]);
var HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;
function hasUnsafeCharacter(text4, allowSpaces) {
  for (let i = 0; i < text4.length; i++) {
    const code = text4.charCodeAt(i);
    if (code === 127 || code < 32 ? !(allowSpaces && code === 9) : code === 32 && !allowSpaces) return true;
  }
  return false;
}
__name(hasUnsafeCharacter, "hasUnsafeCharacter");
var escapeLiteral = /* @__PURE__ */ __name((text4) => text4.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"), "escapeLiteral");
function readGroup(source, start) {
  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === "\\") {
      i++;
    } else if (ch === "(") {
      if (depth > 0 && source[i + 1] !== "?") return { error: "uses a nested capturing group; write it as (?:...)" };
      depth++;
    } else if (ch === ")") {
      depth--;
      if (depth === 0) {
        const pattern = source.slice(start + 1, i);
        if (pattern.length === 0) return { error: "has an empty group" };
        if (pattern.startsWith("?")) return { error: "has a group that starts with ?" };
        return { pattern, end: i + 1 };
      }
    }
  }
  return { error: "has an unclosed (" };
}
__name(readGroup, "readGroup");
function compileSource(source) {
  if (typeof source !== "string" || !source.startsWith("/")) return { error: "must be a string that starts with /" };
  if (source.length > MAX_SOURCE_LENGTH) return { error: `is longer than ${MAX_SOURCE_LENGTH} characters` };
  const keys = [];
  let unnamed = 0;
  let re = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    let name = null;
    let pattern = null;
    if (ch === ":") {
      const match2 = /^[A-Za-z0-9_]+/.exec(source.slice(i + 1));
      if (!match2) return { error: "has a : that is not followed by a name" };
      name = match2[0];
      i += 1 + name.length;
    }
    if (source[i] === "(" && (name !== null || ch === "(")) {
      const group = readGroup(source, i);
      if ("error" in group) return group;
      pattern = group.pattern;
      i = group.end;
    }
    if (name === null && pattern === null) {
      if (ch === "\\" && i + 1 < source.length) {
        re += escapeLiteral(source[i + 1]);
        i += 2;
      } else {
        re += escapeLiteral(ch);
        i++;
      }
      continue;
    }
    const key = name ?? String(unnamed++);
    if (keys.includes(key)) return { error: `uses the name "${key}" twice` };
    keys.push(key);
    const segment = pattern ?? "[^/]+?";
    const modifier = "*+?".includes(source[i] ?? " ") ? source[i++] : "";
    const hasPrefix = re.endsWith("\\/") && (name !== null || modifier !== "");
    if (hasPrefix) re = re.slice(0, -2);
    const prefix = hasPrefix ? "\\/" : "";
    const repeated = `(?:${segment})(?:\\/(?:${segment}))*`;
    if (modifier === "*") re += `(?:${prefix}(${repeated}))?`;
    else if (modifier === "+") re += `${prefix}(${repeated})`;
    else if (modifier === "?") re += `(?:${prefix}(${segment}))?`;
    else re += `${prefix}(${segment})`;
  }
  const full = `^${re}(?:\\/)?$`;
  try {
    new RegExp(full, "i");
  } catch (e) {
    return { error: `is not a valid pattern: ${e.message}` };
  }
  return { re: full, keys };
}
__name(compileSource, "compileSource");
function matchSource(rule, pathname) {
  const match2 = new RegExp(rule.re, "i").exec(pathname);
  if (!match2) return null;
  const params = {};
  rule.keys.forEach((key, index2) => {
    params[key] = match2[index2 + 1] ?? "";
  });
  return params;
}
__name(matchSource, "matchSource");
function conditionValue(condition, request) {
  if (condition.t === "host") return request.host;
  const key = condition.k ?? "";
  if (condition.t === "header") return request.header(key);
  if (condition.t === "cookie") return request.cookie(key);
  return request.query(key);
}
__name(conditionValue, "conditionValue");
function matchCondition(condition, request) {
  const value = conditionValue(condition, request);
  if (value === null) return null;
  if (condition.v === void 0) return {};
  const match2 = new RegExp(`^(?:${condition.v})$`).exec(value);
  if (!match2) return null;
  const groups = {};
  for (const [name, captured] of Object.entries(match2.groups ?? {})) groups[name] = captured ?? "";
  return groups;
}
__name(matchCondition, "matchCondition");
function matchRule(rule, request) {
  const params = matchSource(rule, request.path);
  if (!params) return null;
  for (const condition of rule.missing ?? []) {
    if (matchCondition(condition, request)) return null;
  }
  for (const condition of rule.has ?? []) {
    const groups = matchCondition(condition, request);
    if (!groups) return null;
    Object.assign(params, groups);
  }
  return params;
}
__name(matchRule, "matchRule");
function fillDestination(to, params) {
  const filled = to.replace(/:([A-Za-z0-9_]+)[*+?]?/g, (whole, name) => name in params ? params[name] : whole).replace(/\$(\d+)/g, (whole, index2) => {
    const key = String(Number(index2) - 1);
    return key in params ? params[key] : whole;
  });
  return /^[/\\]/.test(filled) ? filled.replace(/^[/\\]+/, "/") : filled;
}
__name(fillDestination, "fillDestination");
function parseConditions(input, where) {
  if (input === void 0) return { conditions: void 0 };
  if (!Array.isArray(input)) return { error: `${where} must be a list.` };
  if (input.length > MAX_CONDITIONS_PER_RULE) {
    return { error: `${where} may hold at most ${MAX_CONDITIONS_PER_RULE} conditions.` };
  }
  const conditions = [];
  for (const item of input) {
    if (!isRecord(item)) return { error: `${where}: each condition must be an object.` };
    const { type, key, value } = item;
    if (type !== "host" && type !== "header" && type !== "cookie" && type !== "query") {
      return { error: `${where}: type must be "host", "header", "cookie" or "query".` };
    }
    const condition = { t: type };
    if (type === "host") {
      if (typeof value !== "string") return { error: `${where}: a host condition needs a value.` };
    } else {
      if (typeof key !== "string" || key.length === 0 || key.length > 256 || hasUnsafeCharacter(key, false)) {
        return { error: `${where}: a ${type} condition needs a key.` };
      }
      condition.k = type === "header" ? key.toLowerCase() : key;
    }
    if (value !== void 0) {
      if (typeof value !== "string" || value.length > MAX_SOURCE_LENGTH) {
        return { error: `${where}: value must be a string of at most ${MAX_SOURCE_LENGTH} characters.` };
      }
      try {
        new RegExp(`^(?:${value})$`);
      } catch (e) {
        return { error: `${where}: value is not a valid pattern: ${e.message}` };
      }
      condition.v = value;
    }
    conditions.push(condition);
  }
  return { conditions: conditions.length > 0 ? conditions : void 0 };
}
__name(parseConditions, "parseConditions");
var isRecord = /* @__PURE__ */ __name((value) => typeof value === "object" && value !== null && !Array.isArray(value), "isRecord");
var isExternal = /* @__PURE__ */ __name((destination) => /^https?:\/\//i.test(destination), "isExternal");
var isExternalDestination = isExternal;
var EXTERNAL_ORIGIN = /^https?:\/\/[^/?#]*/i;
var PLAIN_HOST = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
function splitExternalDestination(to) {
  const origin = EXTERNAL_ORIGIN.exec(to)?.[0] ?? "";
  return { origin, rest: to.slice(origin.length) };
}
__name(splitExternalDestination, "splitExternalDestination");
function checkExternalOrigin(to) {
  const { origin } = splitExternalDestination(to);
  const authority = origin.replace(/^https?:\/\//i, "");
  const [host = "", port, ...more] = authority.split(":");
  if (authority.includes("@") || more.length > 0 || port !== void 0 && !/^\d{1,5}$/.test(port)) {
    return "has a destination whose site is not a plain domain name, optionally with a port";
  }
  const name = host.toLowerCase();
  if (!PLAIN_HOST.test(name)) {
    return "has a destination whose site is not a plain domain name; a captured value cannot choose the site";
  }
  if (name === "localhost" || /\.(?:localhost|local|internal|lan|home\.arpa)$/.test(name)) {
    return "has a destination on a private network name";
  }
  return null;
}
__name(checkExternalOrigin, "checkExternalOrigin");
function checkDestination(value, allowExternal) {
  if (typeof value !== "string" || value.length === 0) return "needs a destination";
  if (value.length > MAX_DESTINATION_LENGTH)
    return `has a destination longer than ${MAX_DESTINATION_LENGTH} characters`;
  if (hasUnsafeCharacter(value, false)) return "has a destination with a space or control character";
  if (value.startsWith("/") && !value.startsWith("//")) return null;
  if (allowExternal && isExternal(value)) return null;
  return allowExternal ? "has a destination that is neither a path nor an http(s) address" : "has a destination that is not a path";
}
__name(checkDestination, "checkDestination");
function parseRouting(input) {
  if (input === void 0 || input === null) return { routing: null, warnings: [] };
  if (!isRecord(input)) return { error: "routing must be an object." };
  const warnings = [];
  const routing = { redirects: [], rewrites: [], headers: [] };
  for (const key of ["cleanUrls", "trailingSlash"]) {
    const value = input[key];
    if (value === void 0) continue;
    if (typeof value !== "boolean") return { error: `${key} must be true or false.` };
    routing[key] = value;
  }
  const list = /* @__PURE__ */ __name((key) => {
    const value = input[key];
    if (value === void 0) return [];
    if (!Array.isArray(value)) return { error: `${key} must be a list.` };
    return value;
  }, "list");
  for (const kind of ["redirects", "rewrites", "headers"]) {
    const rules = list(kind);
    if (!Array.isArray(rules)) return rules;
    for (const [index2, rule] of rules.entries()) {
      const where = `${kind}[${index2}]`;
      if (!isRecord(rule)) return { error: `${where} must be an object.` };
      const source = compileSource(rule.source);
      if ("error" in source) return { error: `${where}: source ${source.error}.` };
      const has = parseConditions(rule.has, `${where}.has`);
      if ("error" in has) return has;
      const missing = parseConditions(rule.missing, `${where}.missing`);
      if ("error" in missing) return missing;
      const compiled = { ...source };
      if (has.conditions) compiled.has = has.conditions;
      if (missing.conditions) compiled.missing = missing.conditions;
      if (kind === "headers") {
        if (!Array.isArray(rule.headers) || rule.headers.length === 0)
          return { error: `${where} needs a headers list.` };
        const headers = [];
        for (const header of rule.headers) {
          if (!isRecord(header) || typeof header.key !== "string" || typeof header.value !== "string") {
            return { error: `${where}: each header needs a key and a value.` };
          }
          if (!HEADER_NAME.test(header.key)) return { error: `${where}: "${header.key}" is not a valid header name.` };
          if (FORBIDDEN_HEADERS.has(header.key.toLowerCase())) {
            return { error: `${where}: the ${header.key} header cannot be set.` };
          }
          if (header.value.length > 4096 || hasUnsafeCharacter(header.value, true)) {
            return { error: `${where}: the value of ${header.key} is too long or has a control character.` };
          }
          headers.push([header.key, header.value]);
        }
        routing.headers.push({ ...compiled, headers });
        continue;
      }
      const problem = checkDestination(rule.destination, true);
      if (problem) return { error: `${where} ${problem}.` };
      const to = rule.destination;
      if (kind === "rewrites") {
        if (isExternal(to)) {
          const problem2 = checkExternalOrigin(to);
          if (problem2) return { error: `${where} ${problem2}.` };
        }
        routing.rewrites.push({ ...compiled, to });
        continue;
      }
      let status = rule.permanent === false ? 307 : 308;
      if (rule.permanent !== void 0 && typeof rule.permanent !== "boolean") {
        return { error: `${where}: permanent must be true or false.` };
      }
      if (rule.statusCode !== void 0) {
        if (typeof rule.statusCode !== "number" || !REDIRECT_STATUSES.has(rule.statusCode)) {
          return { error: `${where}: statusCode must be 301, 302, 303, 307 or 308.` };
        }
        status = rule.statusCode;
      }
      routing.redirects.push({ ...compiled, to, status });
    }
  }
  const total = routing.redirects.length + routing.rewrites.length + routing.headers.length;
  if (total > MAX_ROUTING_RULES)
    return { error: `At most ${MAX_ROUTING_RULES} routing rules are allowed; found ${total}.` };
  const empty = total === 0 && routing.cleanUrls === void 0 && routing.trailingSlash === void 0;
  return { routing: empty ? null : routing, warnings };
}
__name(parseRouting, "parseRouting");

// ../../packages/config/src/index.ts
var MAX_PROJECT_NAME_LENGTH = 40;
var MAX_FILES_PER_DEPLOYMENT = 2e4;
var MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;
var MAX_PATH_LENGTH = 512;
var RESERVED_PROJECT_NAMES = /* @__PURE__ */ new Set(["www", "api", "app", "admin", "dashboard", "virga"]);
var PROJECT_NAME_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
function validateProjectName(name) {
  if (name.length === 0) return "Project name is empty.";
  if (name.length > MAX_PROJECT_NAME_LENGTH) {
    return `Project name is longer than ${MAX_PROJECT_NAME_LENGTH} characters.`;
  }
  if (!PROJECT_NAME_RE.test(name)) {
    return "Project name may only contain lowercase letters, digits and hyphens, and must start and end with a letter or digit.";
  }
  if (name.includes("--")) return "Project name may not contain consecutive hyphens.";
  if (RESERVED_PROJECT_NAMES.has(name)) return `"${name}" is a reserved name.`;
  return null;
}
__name(validateProjectName, "validateProjectName");
var SHA256_RE = /^[0-9a-f]{64}$/;
function isSha256(value) {
  return typeof value === "string" && SHA256_RE.test(value);
}
__name(isSha256, "isSha256");
function validateManifestPath(path) {
  if (!path.startsWith("/")) return "must start with /";
  if (path.length > MAX_PATH_LENGTH) return `is longer than ${MAX_PATH_LENGTH} characters`;
  if (path.endsWith("/")) return "must name a file, not a directory";
  if (path.includes("\\") || path.includes("\0")) return "contains a forbidden character";
  for (const segment of path.slice(1).split("/")) {
    if (segment === "" || segment === "." || segment === "..") return "contains an empty or relative segment";
  }
  return null;
}
__name(validateManifestPath, "validateManifestPath");
function parseManifest(input) {
  if (!Array.isArray(input)) return { error: "files must be an array." };
  if (input.length === 0) return { error: "A deployment needs at least one file." };
  if (input.length > MAX_FILES_PER_DEPLOYMENT) {
    return { error: `A deployment may hold at most ${MAX_FILES_PER_DEPLOYMENT} files.` };
  }
  const seen = /* @__PURE__ */ new Set();
  const files = [];
  for (const item of input) {
    if (typeof item !== "object" || item === null) return { error: "Each file must be an object." };
    const { path, sha256: sha2562, size } = item;
    if (typeof path !== "string") return { error: "Each file needs a path." };
    const pathError = validateManifestPath(path);
    if (pathError) return { error: `Path ${JSON.stringify(path)} ${pathError}.` };
    if (seen.has(path)) return { error: `Path ${JSON.stringify(path)} is listed twice.` };
    if (!isSha256(sha2562)) return { error: `File ${path} needs a lowercase hex sha256.` };
    if (typeof size !== "number" || !Number.isInteger(size) || size < 0) {
      return { error: `File ${path} needs a whole, non-negative size.` };
    }
    if (size > MAX_FILE_SIZE_BYTES) {
      return { error: `File ${path} is larger than ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB.` };
    }
    seen.add(path);
    files.push({ path, sha256: sha2562, size });
  }
  return { files };
}
__name(parseManifest, "parseManifest");
var GIT_REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
var GIT_SHA = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
function isGitRef(ref2) {
  if (ref2.length === 0 || ref2.length > 255) return false;
  for (const ch of ref2) {
    const code = ch.charCodeAt(0);
    if (code <= 32 || code === 127 || "~^:?*[\\".includes(ch)) return false;
  }
  return true;
}
__name(isGitRef, "isGitRef");
function normalizeGitRepo(repo) {
  return typeof repo === "string" && GIT_REPO.test(repo) ? repo.toLowerCase() : null;
}
__name(normalizeGitRepo, "normalizeGitRepo");
function parseGitMeta(input) {
  if (input === void 0 || input === null) return { git: null };
  if (typeof input !== "object" || Array.isArray(input)) return { error: "git must be an object." };
  const { repo, sha, ref: ref2 } = input;
  if (typeof repo !== "string" || !GIT_REPO.test(repo)) return { error: 'git.repo must look like "owner/name".' };
  if (typeof sha !== "string" || !GIT_SHA.test(sha)) return { error: "git.sha must be a full lowercase commit hash." };
  if (typeof ref2 !== "string" || !isGitRef(ref2)) return { error: "git.ref must be a branch or tag name." };
  return { git: { repo, sha, ref: ref2 } };
}
__name(parseGitMeta, "parseGitMeta");
var DNS_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
function validateCustomDomain(hostname) {
  if (typeof hostname !== "string" || hostname.length === 0) return "A domain is needed, for example www.example.com.";
  if (hostname.length > 253) return "That domain is too long.";
  if (hostname !== hostname.toLowerCase()) return "Write the domain in lowercase.";
  const labels = hostname.split(".");
  if (labels.length < 2) return "A domain needs at least two parts, for example example.com.";
  if (!labels.every((label) => DNS_LABEL.test(label))) {
    return "A domain may contain only letters, digits, hyphens and dots. Leave out https:// and any path.";
  }
  if (/^\d+$/.test(labels[labels.length - 1])) return "An IP address cannot be used as a domain.";
  return null;
}
__name(validateCustomDomain, "validateCustomDomain");

// ../api/src/blobs.ts
var IN_CHUNK = 5e3;
var IN_HASHES = "sha256 IN (SELECT value FROM json_each(?))";
var BLOB_GRACE_MS = 24 * 60 * 60 * 1e3;
var CLOCK_MARGIN_MS = 5e3;
var TOMBSTONE_TTL_MS = 60 * 60 * 1e3;
var pendingManifestKey = /* @__PURE__ */ __name((deploymentId) => `manifests/${deploymentId}.json`, "pendingManifestKey");
async function runAll(d1, statements) {
  if (statements.length > 0) await d1.batch(statements);
}
__name(runAll, "runAll");
async function findMissing(d1, teamId, hashes) {
  const have = /* @__PURE__ */ new Set();
  for (const group of chunk(hashes, IN_CHUNK)) {
    const { results } = await d1.prepare(`SELECT sha256 FROM blobs WHERE team_id = ? AND ${IN_HASHES}`).bind(teamId, JSON.stringify(group)).all();
    for (const row of results) have.add(row.sha256);
  }
  return hashes.filter((h) => !have.has(h));
}
__name(findMissing, "findMissing");
async function touchUnused(d1, teamId, hashes) {
  const now = Date.now();
  await runAll(
    d1,
    chunk(hashes, IN_CHUNK).map(
      (group) => d1.prepare(`UPDATE blobs SET unreferenced_at = ? WHERE team_id = ? AND refs = 0 AND ${IN_HASHES}`).bind(now, teamId, JSON.stringify(group))
    )
  );
}
__name(touchUnused, "touchUnused");
async function countDeployment(d1, teamId, deploymentId, hashes, options) {
  const groups = chunk(hashes, IN_CHUNK);
  const statements = groups.map(
    (group) => d1.prepare(
      `UPDATE blobs SET refs = refs + 1, unreferenced_at = NULL
         WHERE team_id = ? AND ${IN_HASHES}
           AND EXISTS (SELECT 1 FROM deployments WHERE id = ? AND blobs_counted = 0)`
    ).bind(teamId, JSON.stringify(group), deploymentId)
  );
  if (options.verify) {
    for (const group of groups) {
      statements.push(
        d1.prepare(
          `SELECT json_extract(CASE WHEN (
               SELECT COUNT(*) FROM blobs WHERE team_id = ? AND ${IN_HASHES}
             ) = ? THEN '{}' ELSE '{' END, '$')`
        ).bind(teamId, JSON.stringify(group), group.length)
      );
    }
  }
  statements.push(d1.prepare("UPDATE deployments SET blobs_counted = 1 WHERE id = ?").bind(deploymentId));
  await runAll(d1, statements);
}
__name(countDeployment, "countDeployment");
async function deploymentHashes(env, deploymentId) {
  const stored = await env.ROUTES.get(manifestKey(deploymentId), "json") ?? await (await env.BUCKET.get(pendingManifestKey(deploymentId)))?.json();
  if (!stored) return null;
  return [...new Set(Object.values(unpackDeployment(stored).files).map(([sha2562]) => sha2562))];
}
__name(deploymentHashes, "deploymentHashes");
async function deleteDeploymentRow(env, deployment) {
  const hashes = deployment.blobsCounted ? await deploymentHashes(env, deployment.id) ?? [] : [];
  const now = Date.now();
  const statements = chunk(hashes, IN_CHUNK).map(
    (group) => env.DB.prepare(
      `UPDATE blobs
       SET unreferenced_at = CASE WHEN refs <= 1 THEN ? ELSE unreferenced_at END, refs = refs - 1
       WHERE team_id = ? AND ${IN_HASHES} AND refs > 0
         AND EXISTS (SELECT 1 FROM deployments WHERE id = ? AND blobs_counted = 1)`
    ).bind(now, deployment.teamId, JSON.stringify(group), deployment.id)
  );
  statements.push(env.DB.prepare("DELETE FROM deployments WHERE id = ?").bind(deployment.id));
  await runAll(env.DB, statements);
}
__name(deleteDeploymentRow, "deleteDeploymentRow");
function tombstoneAllows(tombstone, startedAt) {
  return !tombstone || tombstone.r2DeletedAt !== null && tombstone.r2DeletedAt < startedAt - CLOCK_MARGIN_MS;
}
__name(tombstoneAllows, "tombstoneAllows");
async function storeBlob(env, db, teamId, sha2562, body) {
  const startedAt = Date.now();
  const where = and(eq(blobTombstones.teamId, teamId), eq(blobTombstones.sha256, sha2562));
  if (!tombstoneAllows(await db.query.blobTombstones.findFirst({ where }), startedAt)) return false;
  await env.BUCKET.put(blobKey(teamId, sha2562), body);
  const safeBefore = startedAt - CLOCK_MARGIN_MS;
  await runAll(env.DB, [
    env.DB.prepare(
      `INSERT INTO blobs (team_id, sha256, size, created_at, refs, unreferenced_at)
       SELECT ?, ?, ?, ?, 0, ?
       WHERE NOT EXISTS (
         SELECT 1 FROM blob_tombstones WHERE team_id = ? AND sha256 = ?
           AND (r2_deleted_at IS NULL OR r2_deleted_at >= ?)
       )
       ON CONFLICT (team_id, sha256) DO UPDATE SET unreferenced_at = excluded.unreferenced_at WHERE blobs.refs = 0`
    ).bind(teamId, sha2562, body.byteLength, startedAt, startedAt, teamId, sha2562, safeBefore),
    env.DB.prepare("DELETE FROM blob_tombstones WHERE team_id = ? AND sha256 = ? AND r2_deleted_at < ?").bind(
      teamId,
      sha2562,
      safeBefore
    )
  ]);
  const row = await db.query.blobs.findFirst({ where: and(eq(blobs.teamId, teamId), eq(blobs.sha256, sha2562)) });
  return Boolean(row);
}
__name(storeBlob, "storeBlob");
var DAY_MS = 24 * 60 * 60 * 1e3;
var MAX_RETIRED_PER_RUN = 50;
async function collectGarbage(env) {
  const db = createDb(env.DB);
  const now = Date.now();
  const report = { counted: 0, expired: 0, retired: 0, collected: 0 };
  const uncounted = await db.query.deployments.findMany({
    where: and(eq(deployments.status, "ready"), eq(deployments.blobsCounted, false)),
    // In no particular order, so one that cannot be counted does not hold up the rest.
    orderBy: sql`random()`,
    limit: 20
  });
  for (const deployment of uncounted) {
    const hashes = await deploymentHashes(env, deployment.id);
    if (!hashes) {
      console.warn(`clean-up: deployment ${deployment.id} has no file list; its team's files will not be collected`);
      continue;
    }
    await countDeployment(env.DB, deployment.teamId, deployment.id, hashes, { verify: false });
    report.counted++;
  }
  const stale = await db.query.deployments.findMany({
    where: and(eq(deployments.status, "uploading"), lt(deployments.createdAt, now - BLOB_GRACE_MS)),
    limit: 20
  });
  for (const deployment of stale) {
    await env.ROUTES.delete(hostKey(deployment.hostname));
    await deleteDeploymentRow(env, deployment);
    await env.ROUTES.delete(manifestKey(deployment.id));
    report.expired++;
  }
  if (stale.length > 0) await env.BUCKET.delete(stale.map((d) => pendingManifestKey(d.id)));
  const old = await env.DB.prepare(
    `SELECT d.id, d.team_id AS teamId, d.hostname, d.blobs_counted AS blobsCounted
       FROM deployments d JOIN projects p ON p.id = d.project_id
      WHERE p.preview_retention_days IS NOT NULL
        AND d.status = 'ready' AND d.target = 'preview'
        AND (p.production_deployment_id IS NULL OR p.production_deployment_id != d.id)
        AND d.created_at < ? - p.preview_retention_days * ${DAY_MS}
      ORDER BY d.created_at
      LIMIT ${MAX_RETIRED_PER_RUN}`
  ).bind(now).all();
  for (const deployment of old.results) {
    await env.ROUTES.delete(hostKey(deployment.hostname));
    await deleteDeploymentRow(env, { ...deployment, blobsCounted: deployment.blobsCounted === 1 });
    await env.ROUTES.delete(manifestKey(deployment.id));
    report.retired++;
  }
  await runAll(env.DB, [
    env.DB.prepare(
      `INSERT OR REPLACE INTO blob_tombstones (team_id, sha256, created_at, r2_deleted_at)
       SELECT team_id, sha256, ?, NULL FROM blobs
       WHERE refs = 0 AND COALESCE(unreferenced_at, created_at) < ?
         AND team_id NOT IN (SELECT team_id FROM deployments WHERE status = 'ready' AND blobs_counted = 0)
       LIMIT 500`
    ).bind(now, now - BLOB_GRACE_MS),
    env.DB.prepare(
      `DELETE FROM blobs WHERE refs = 0 AND EXISTS (
         SELECT 1 FROM blob_tombstones t
         WHERE t.team_id = blobs.team_id AND t.sha256 = blobs.sha256 AND t.r2_deleted_at IS NULL
       )`
    )
  ]);
  const condemned = await db.query.blobTombstones.findMany({ where: isNull(blobTombstones.r2DeletedAt), limit: 1e3 });
  if (condemned.length > 0) {
    await env.BUCKET.delete(condemned.map((t) => blobKey(t.teamId, t.sha256)));
    const deletedAt = Date.now();
    const byTeam = /* @__PURE__ */ new Map();
    for (const t of condemned) byTeam.set(t.teamId, [...byTeam.get(t.teamId) ?? [], t.sha256]);
    const statements = [];
    for (const [teamId, hashes] of byTeam) {
      for (const group of chunk(hashes, IN_CHUNK)) {
        statements.push(
          env.DB.prepare(
            `UPDATE blob_tombstones SET r2_deleted_at = ?
             WHERE team_id = ? AND r2_deleted_at IS NULL AND ${IN_HASHES}`
          ).bind(deletedAt, teamId, JSON.stringify(group))
        );
      }
    }
    await runAll(env.DB, statements);
    report.collected = condemned.length;
  }
  await db.delete(blobTombstones).where(lt(blobTombstones.r2DeletedAt, now - TOMBSTONE_TTL_MS));
  return report;
}
__name(collectGarbage, "collectGarbage");

// ../api/src/envvars.ts
var MIN_KEY_LENGTH = 32;
function encryptionConfigured(env, requestUrl) {
  return (usableSecret(env.VIRGA_ENV_KEY, requestUrl)?.length ?? 0) >= MIN_KEY_LENGTH;
}
__name(encryptionConfigured, "encryptionConfigured");
async function encryptionKey(env, requestUrl) {
  if (!encryptionConfigured(env, requestUrl)) {
    throw new HttpError(
      501,
      "Environment variables are not set up on this server. Set the VIRGA_ENV_KEY secret to a long random value of your own; the example value from the repository is not accepted."
    );
  }
  const raw2 = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.VIRGA_ENV_KEY));
  return crypto.subtle.importKey("raw", raw2, "AES-GCM", false, ["encrypt", "decrypt"]);
}
__name(encryptionKey, "encryptionKey");
var slot = /* @__PURE__ */ __name((projectId, key, target) => new TextEncoder().encode(`${projectId}
${key}
${target}`), "slot");
var toBase642 = /* @__PURE__ */ __name((bytes) => btoa(String.fromCharCode(...bytes)), "toBase64");
var fromBase642 = /* @__PURE__ */ __name((text4) => Uint8Array.from(atob(text4), (ch) => ch.charCodeAt(0)), "fromBase64");
async function encrypt(key, value, additionalData) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData }, key, new TextEncoder().encode(value))
  );
  let body = "";
  for (let i = 0; i < sealed.length; i += 8192) body += String.fromCharCode(...sealed.subarray(i, i + 8192));
  return `v1:${toBase642(iv)}:${btoa(body)}`;
}
__name(encrypt, "encrypt");
async function decrypt(key, stored, additionalData) {
  const [version2, iv, body] = stored.split(":");
  if (version2 !== "v1" || !iv || body === void 0) throw new Error("unknown format");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase642(iv), additionalData },
    key,
    fromBase642(body)
  );
  return new TextDecoder().decode(plain);
}
__name(decrypt, "decrypt");
function addEnvRoutes(routes, findProject2) {
  routes.get("/:name/env", async (c) => {
    const project = await findProject2(c);
    const principal = c.get("principal");
    const wantValues = c.req.query("values") === "true";
    const target = c.req.query("target");
    if (target !== void 0 && !isEnvTarget(target)) {
      throw new HttpError(400, `target must be one of: ${ENV_TARGETS.join(", ")}.`);
    }
    const hidden = principal.scopePreviewOnly ? ["production"] : [];
    if (target && hidden.includes(target)) {
      throw new HttpError(403, "This branch may not read the production variables of this project.");
    }
    const targets = (target ? [target] : [...ENV_TARGETS]).filter((t) => !hidden.includes(t));
    const rows = await c.get("db").query.envVars.findMany({
      where: and(eq(envVars.projectId, project.id), inArray(envVars.target, targets)),
      orderBy: [envVars.key, envVars.target]
    });
    const key = wantValues && rows.length > 0 ? await encryptionKey(c.env, c.req.url) : null;
    const env = [];
    for (const row of rows) {
      let value;
      if (key) {
        try {
          value = await decrypt(key, row.value, slot(project.id, row.key, row.target));
        } catch {
          throw new HttpError(
            500,
            `The value of ${row.key} (${row.target}) cannot be read. Was VIRGA_ENV_KEY changed? Set the variable again.`
          );
        }
      }
      env.push({ key: row.key, target: row.target, updatedAt: row.updatedAt, ...key ? { value } : {} });
    }
    if (wantValues) c.header("cache-control", "no-store");
    return c.json({ env });
  });
  routes.put("/:name/env", async (c) => {
    const project = await findProject2(c);
    const body = await c.req.json().catch(() => null);
    const keyError = validateEnvKey(body?.key);
    if (keyError) throw new HttpError(400, keyError);
    const valueError = validateEnvValue(body?.value);
    if (valueError) throw new HttpError(400, valueError);
    const name = body?.key;
    const value = body?.value;
    const wanted = body?.targets ?? [...ENV_TARGETS];
    if (!Array.isArray(wanted) || wanted.length === 0 || !wanted.every(isEnvTarget)) {
      throw new HttpError(400, `targets must be a list of: ${ENV_TARGETS.join(", ")}.`);
    }
    const targets = [...new Set(wanted)];
    const db = c.get("db");
    const existing = await db.query.envVars.findMany({
      where: eq(envVars.projectId, project.id),
      columns: { key: true, target: true }
    });
    const added = targets.filter((t) => !existing.some((row) => row.key === name && row.target === t)).length;
    if (existing.length + added > MAX_ENV_VARS_PER_PROJECT) {
      throw new HttpError(400, `A project may have at most ${MAX_ENV_VARS_PER_PROJECT} variables.`);
    }
    const key = await encryptionKey(c.env, c.req.url);
    const now = Date.now();
    for (const target of targets) {
      const sealed = await encrypt(key, value, slot(project.id, name, target));
      await db.insert(envVars).values({
        id: randomId(),
        projectId: project.id,
        teamId: project.teamId,
        key: name,
        target,
        value: sealed,
        createdAt: now,
        updatedAt: now
      }).onConflictDoUpdate({
        target: [envVars.projectId, envVars.key, envVars.target],
        set: { value: sealed, updatedAt: now }
      });
    }
    return c.json({ ok: true, key: name, targets, created: added > 0 });
  });
  routes.delete("/:name/env/:key", async (c) => {
    const project = await findProject2(c);
    const target = c.req.query("target");
    if (target !== void 0 && !isEnvTarget(target)) {
      throw new HttpError(400, `target must be one of: ${ENV_TARGETS.join(", ")}.`);
    }
    const removed = await c.get("db").delete(envVars).where(
      and(
        eq(envVars.projectId, project.id),
        eq(envVars.key, c.req.param("key")),
        ...target ? [eq(envVars.target, target)] : []
      )
    ).returning({ id: envVars.id });
    if (removed.length === 0) throw new HttpError(404, "No such variable.");
    return c.json({ ok: true });
  });
}
__name(addEnvRoutes, "addEnvRoutes");

// ../api/src/protection.ts
var isMode = /* @__PURE__ */ __name((value) => PROTECTION_MODES.includes(value), "isMode");
function hostRecord(project, deploymentId, production) {
  const record = { deploymentId, teamId: project.teamId, production };
  const covered = project.protectionMode === "all" || project.protectionMode === "previews" && !production;
  if (covered && project.protection) record.protect = JSON.parse(project.protection);
  return record;
}
__name(hostRecord, "hostRecord");
function protectionDiffers(a, b) {
  return a.protectionMode !== b.protectionMode || a.protection !== b.protection;
}
__name(protectionDiffers, "protectionDiffers");
var chunk2 = /* @__PURE__ */ __name((items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size)), "chunk");
async function rewriteHostRecords(c, projectId) {
  const db = c.get("db");
  const project = await db.query.projects.findFirst({ where: eq(projects.id, projectId) });
  if (!project) return 0;
  const writes = [];
  const ready = await db.query.deployments.findMany({
    where: and(eq(deployments.projectId, project.id), eq(deployments.status, "ready")),
    columns: { id: true, hostname: true }
  });
  for (const row of ready) writes.push([row.hostname, hostRecord(project, row.id, false)]);
  if (project.productionDeploymentId) {
    const production = hostRecord(project, project.productionDeploymentId, true);
    const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
    if (deploy) writes.push([`${project.name}.${deploy}`, production]);
    const custom = await db.query.domains.findMany({ where: eq(domains.projectId, project.id) });
    for (const row of custom) writes.push([row.hostname, production]);
  }
  for (const group of chunk2(writes, 25)) {
    await Promise.all(group.map(([hostname, record]) => c.env.ROUTES.put(hostKey(hostname), JSON.stringify(record))));
  }
  return writes.length;
}
__name(rewriteHostRecords, "rewriteHostRecords");
function addProtectionRoutes(routes, findProject2) {
  routes.get("/:name/protection", async (c) => {
    const project = await findProject2(c);
    return c.json({ protection: { mode: isMode(project.protectionMode) ? project.protectionMode : "off" } });
  });
  routes.put("/:name/protection", async (c) => {
    const project = await findProject2(c);
    const body = await c.req.json().catch(() => null);
    const mode = body?.mode;
    if (mode !== "off" && !isMode(mode)) throw new HttpError(400, 'mode must be "off", "previews" or "all".');
    let stored = null;
    if (mode !== "off") {
      if (body?.password === void 0) {
        if (!project.protection) throw new HttpError(400, "A password is required to turn protection on.");
        stored = project.protection;
      } else {
        const password = body.password;
        if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
          throw new HttpError(400, `The password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
        }
        if (password.length > MAX_PASSWORD_LENGTH) {
          throw new HttpError(400, `The password must be at most ${MAX_PASSWORD_LENGTH} characters.`);
        }
        stored = JSON.stringify(await hashPassword(password));
      }
    }
    const next = { protectionMode: mode === "off" ? null : mode, protection: stored };
    await c.get("db").update(projects).set(next).where(eq(projects.id, project.id));
    const hostnames = await rewriteHostRecords(c, project.id);
    return c.json({ protection: { mode }, hostnames });
  });
}
__name(addProtectionRoutes, "addProtectionRoutes");

// ../api/src/deployments.ts
var MAX_RETENTION_DAYS = 3650;
function deployDomain(c) {
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  if (!domain) {
    throw new HttpError(409, "This server has no DEPLOY_DOMAIN set, so it cannot serve deployments yet.");
  }
  return domain;
}
__name(deployDomain, "deployDomain");
function urlFor(c, hostname) {
  const { protocol, port } = new URL(c.req.url);
  return `${protocol}//${hostname}${port ? `:${port}` : ""}`;
}
__name(urlFor, "urlFor");
function present(c, d, project) {
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  const current = d.id === project.productionDeploymentId;
  return {
    id: d.id,
    project: project.name,
    target: d.target,
    status: d.status,
    url: urlFor(c, d.hostname),
    /** True for the one deployment the project's production hostname serves. */
    current,
    productionUrl: current && domain ? urlFor(c, `${project.name}.${domain}`) : null,
    fileCount: d.fileCount,
    totalSize: d.totalSize,
    createdAt: d.createdAt,
    readyAt: d.readyAt,
    /** Where the files came from, as reported by whoever deployed. Not verified. */
    git: d.gitRepo && d.gitSha && d.gitRef ? { repo: d.gitRepo, sha: d.gitSha, ref: d.gitRef } : null
  };
}
__name(present, "present");
async function pointDomains(c, projectId, record) {
  const rows = await c.get("db").query.domains.findMany({ where: eq(domains.projectId, projectId) });
  await Promise.all(rows.map((row) => c.env.ROUTES.put(hostKey(row.hostname), JSON.stringify(record))));
}
__name(pointDomains, "pointDomains");
async function findProject(c) {
  const principal = c.get("principal");
  const project = await c.get("db").query.projects.findFirst({
    where: and(eq(projects.name, c.req.param("name") ?? ""), eq(projects.teamId, principal.teamId))
  });
  if (!project || principal.scopeProjectId && principal.scopeProjectId !== project.id) {
    throw new HttpError(404, "Project not found.");
  }
  return project;
}
__name(findProject, "findProject");
function checkScope(c, projectId) {
  const scope = c.get("principal").scopeProjectId;
  if (scope && scope !== projectId) throw new HttpError(404, "Deployment not found.");
}
__name(checkScope, "checkScope");
var projectRoutes = new Hono3();
projectRoutes.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const name = body?.name;
  if (typeof name !== "string") throw new HttpError(400, "name is required.");
  const nameError = validateProjectName(name);
  if (nameError) throw new HttpError(400, nameError);
  const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  if (deploy && `${name}.${deploy}` === c.env.CONTROL_HOST?.trim().toLowerCase()) {
    throw new HttpError(400, `"${name}" is reserved on this server.`);
  }
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const created = await db.insert(projects).values({ id: randomId(), teamId, name, createdAt: Date.now() }).onConflictDoNothing().returning();
  if (created.length === 0) throw new HttpError(409, `The project name "${name}" is already taken.`);
  const project = created[0];
  return c.json(
    { project: { id: project.id, name: project.name, createdAt: project.createdAt, productionUrl: null } },
    201
  );
});
projectRoutes.post("/:name/repositories", async (c) => {
  const project = await findProject(c);
  const body = await c.req.json().catch(() => null);
  const repo = normalizeGitRepo(body?.repo);
  if (!repo) throw new HttpError(400, 'Give the repository as "owner/name".');
  const branch = body.productionBranch;
  let productionBranch = null;
  if (branch !== void 0 && branch !== null && branch !== "") {
    if (typeof branch !== "string" || !isGitRef(branch) || branch.startsWith("refs/")) {
      throw new HttpError(400, 'productionBranch must be a branch name such as "main".');
    }
    productionBranch = branch;
  }
  const createdAt = Date.now();
  await c.get("db").insert(projectRepositories).values({ projectId: project.id, repo, teamId: project.teamId, createdAt, productionBranch }).onConflictDoUpdate({
    target: [projectRepositories.projectId, projectRepositories.repo],
    set: { productionBranch, repoId: null }
  });
  await c.get("db").delete(apiTokens).where(and(eq(apiTokens.scopeProjectId, project.id), eq(apiTokens.scopeRepo, repo)));
  return c.json({ repository: { repo, productionBranch } }, 201);
});
projectRoutes.delete("/:name/repositories", async (c) => {
  const project = await findProject(c);
  const repo = normalizeGitRepo(c.req.query("repo"));
  if (!repo) throw new HttpError(400, 'Give the repository as "?repo=owner/name".');
  const db = c.get("db");
  const removed = await db.delete(projectRepositories).where(and(eq(projectRepositories.projectId, project.id), eq(projectRepositories.repo, repo))).returning();
  if (removed.length === 0) throw new HttpError(404, "That repository is not connected to this project.");
  await db.delete(apiTokens).where(and(eq(apiTokens.scopeProjectId, project.id), eq(apiTokens.scopeRepo, repo)));
  return c.json({ ok: true });
});
projectRoutes.delete("/:name", async (c) => {
  const project = await findProject(c);
  const db = c.get("db");
  const [deploymentRows, domainRows] = await Promise.all([
    db.query.deployments.findMany({ where: eq(deployments.projectId, project.id) }),
    db.query.domains.findMany({ where: eq(domains.projectId, project.id) })
  ]);
  const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  const remove = /* @__PURE__ */ __name(async (keys) => {
    for (const group of chunk(keys, 25)) await Promise.all(group.map((key) => c.env.ROUTES.delete(key)));
  }, "remove");
  await remove([
    ...deploy ? [hostKey(`${project.name}.${deploy}`)] : [],
    ...domainRows.map((row) => hostKey(row.hostname)),
    ...deploymentRows.map((row) => hostKey(row.hostname))
  ]);
  for (const row of deploymentRows) await deleteDeploymentRow(c.env, row);
  if (deploymentRows.length > 0) {
    await remove(deploymentRows.map((row) => manifestKey(row.id)));
    await c.env.BUCKET.delete(deploymentRows.map((row) => pendingManifestKey(row.id)));
  }
  await db.delete(apiTokens).where(eq(apiTokens.scopeProjectId, project.id));
  await db.delete(projects).where(eq(projects.id, project.id));
  return c.json({ ok: true });
});
projectRoutes.get("/:name/domains", async (c) => {
  const project = await findProject(c);
  const rows = await c.get("db").query.domains.findMany({
    where: eq(domains.projectId, project.id),
    orderBy: domains.hostname
  });
  return c.json({ domains: rows.map((row) => ({ hostname: row.hostname, createdAt: row.createdAt })) });
});
projectRoutes.post("/:name/domains", async (c) => {
  const project = await findProject(c);
  const body = await c.req.json().catch(() => null);
  const hostname = typeof body?.hostname === "string" ? body.hostname.trim().toLowerCase().replace(/\.$/, "") : "";
  const problem = validateCustomDomain(hostname);
  if (problem) throw new HttpError(400, problem);
  const control = c.env.CONTROL_HOST?.trim().toLowerCase();
  const deploy = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  if (hostname === control) throw new HttpError(400, "That is the address of this Virga dashboard.");
  if (deploy && hostname.endsWith(`.${deploy}`)) {
    throw new HttpError(400, `Addresses under ${deploy} are assigned by project name and cannot be added as domains.`);
  }
  const db = c.get("db");
  const { teamId } = c.get("principal");
  await db.insert(domains).values({ hostname, projectId: project.id, teamId, createdAt: Date.now() }).onConflictDoNothing();
  const row = await db.query.domains.findFirst({ where: eq(domains.hostname, hostname) });
  if (!row || row.teamId !== teamId || row.projectId !== project.id) {
    throw new HttpError(409, `The domain ${hostname} is already in use.`);
  }
  if (project.productionDeploymentId) {
    const record = hostRecord(project, project.productionDeploymentId, true);
    await c.env.ROUTES.put(hostKey(hostname), JSON.stringify(record));
  }
  return c.json({ domain: { hostname: row.hostname, createdAt: row.createdAt } }, 201);
});
projectRoutes.delete("/:name/domains/:hostname", async (c) => {
  const project = await findProject(c);
  const hostname = c.req.param("hostname").toLowerCase();
  const db = c.get("db");
  const row = await db.query.domains.findFirst({
    where: and(eq(domains.hostname, hostname), eq(domains.projectId, project.id))
  });
  if (!row) throw new HttpError(404, "That domain is not on this project.");
  await c.env.ROUTES.delete(hostKey(hostname));
  await db.delete(domains).where(eq(domains.hostname, hostname));
  return c.json({ ok: true });
});
projectRoutes.get("/", async (c) => {
  const rows = await c.get("db").query.projects.findMany({
    where: eq(projects.teamId, c.get("principal").teamId),
    orderBy: desc(projects.createdAt)
  });
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  return c.json({
    projects: rows.map((p) => ({
      id: p.id,
      name: p.name,
      createdAt: p.createdAt,
      productionUrl: p.productionDeploymentId && domain ? urlFor(c, `${p.name}.${domain}`) : null
    }))
  });
});
projectRoutes.get("/:name", async (c) => {
  const db = c.get("db");
  const project = await findProject(c);
  const rows = await db.query.deployments.findMany({
    where: eq(deployments.projectId, project.id),
    orderBy: desc(deployments.createdAt),
    limit: 50
  });
  const domain = c.env.DEPLOY_DOMAIN?.trim().toLowerCase();
  return c.json({
    project: {
      id: project.id,
      name: project.name,
      createdAt: project.createdAt,
      productionDeploymentId: project.productionDeploymentId,
      productionUrl: project.productionDeploymentId && domain ? urlFor(c, `${project.name}.${domain}`) : null,
      /** Password protection: "off", "previews" or "all". */
      protection: project.protectionMode ?? "off",
      /** Previews older than this many days are removed. Null keeps them. */
      previewRetentionDays: project.previewRetentionDays
    },
    deployments: rows.map((d) => present(c, d, project)),
    domains: (await db.query.domains.findMany({ where: eq(domains.projectId, project.id), orderBy: domains.hostname })).map((row) => ({ hostname: row.hostname, createdAt: row.createdAt })),
    repositories: (await db.query.projectRepositories.findMany({
      where: eq(projectRepositories.projectId, project.id),
      orderBy: projectRepositories.repo
    })).map((row) => ({ repo: row.repo, productionBranch: row.productionBranch, createdAt: row.createdAt }))
  });
});
var deploymentRoutes = new Hono3();
deploymentRoutes.post("/", async (c) => {
  const domain = deployDomain(c);
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const body = await c.req.json().catch(() => null);
  if (!body) throw new HttpError(400, "The request body must be JSON.");
  const name = body.project;
  if (typeof name !== "string") throw new HttpError(400, "project is required.");
  const nameError = validateProjectName(name);
  if (nameError) throw new HttpError(400, nameError);
  if (`${name}.${domain}` === c.env.CONTROL_HOST?.trim().toLowerCase()) {
    throw new HttpError(400, `"${name}" is reserved on this server.`);
  }
  const target = body.target ?? "preview";
  if (target !== "preview" && target !== "production") {
    throw new HttpError(400, 'target must be "preview" or "production".');
  }
  const parsed = parseManifest(body.files);
  if ("error" in parsed) throw new HttpError(400, parsed.error);
  const files = parsed.files;
  const parsedGit = parseGitMeta(body.git);
  if ("error" in parsedGit) throw new HttpError(400, parsedGit.error);
  const git = parsedGit.git;
  const parsedRouting = parseRouting(body.routing);
  if ("error" in parsedRouting) throw new HttpError(400, parsedRouting.error);
  const principal = c.get("principal");
  if (!principal.scopeProjectId) {
    await db.insert(projects).values({ id: randomId(), teamId, name, createdAt: Date.now() }).onConflictDoNothing();
  }
  const project = await db.query.projects.findFirst({ where: eq(projects.name, name) });
  if (principal.scopeProjectId && project?.id !== principal.scopeProjectId) {
    throw new HttpError(403, "This token can only deploy to its own project.");
  }
  if (principal.scopePreviewOnly && target === "production") {
    throw new HttpError(403, "This branch may not deploy to production for this project. Deploy a preview instead.");
  }
  if (!project || project.teamId !== teamId) {
    throw new HttpError(409, `The project name "${name}" is already taken.`);
  }
  if (principal.scopeRepo && git && git.repo.toLowerCase() !== principal.scopeRepo) {
    throw new HttpError(400, "git.repo does not match the repository this token was issued to.");
  }
  const id = randomId(10);
  const manifest = {};
  let totalSize = 0;
  for (const f of files) {
    manifest[f.path] = [f.sha256, f.size];
    totalSize += f.size;
  }
  await c.env.BUCKET.put(pendingManifestKey(id), packDeployment({ files: manifest, routing: parsedRouting.routing }));
  const row = {
    id,
    projectId: project.id,
    teamId,
    target,
    status: "uploading",
    // Project names cannot contain "--", so a deployment hostname can never
    // be claimed as the production hostname of another project.
    hostname: `${name}--${id}.${domain}`,
    fileCount: files.length,
    totalSize,
    createdAt: Date.now(),
    readyAt: null,
    gitRepo: git?.repo ?? null,
    gitSha: git?.sha ?? null,
    gitRef: git?.ref ?? null,
    blobsCounted: false
  };
  await db.insert(deployments).values(row);
  const hashes = [...new Set(files.map((f) => f.sha256))];
  await touchUnused(c.env.DB, teamId, hashes);
  const missing = await findMissing(c.env.DB, teamId, hashes);
  return c.json({ deployment: present(c, row, project), missing, warnings: parsedRouting.warnings }, 201);
});
deploymentRoutes.post("/:id/finalize", async (c) => {
  const domain = deployDomain(c);
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, teamId))
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (!project) throw new HttpError(404, "Deployment not found.");
  if (deployment.status === "ready") return c.json({ deployment: present(c, deployment, project) });
  if (deployment.status !== "uploading") throw new HttpError(409, "This deployment failed and cannot be finalized.");
  if (c.get("principal").scopePreviewOnly && deployment.target === "production") {
    throw new HttpError(403, "This branch may not deploy to production for this project.");
  }
  const pending = await c.env.BUCKET.get(pendingManifestKey(deployment.id));
  if (!pending) throw new HttpError(409, "The deployment's file list is gone. Start a new deployment.");
  const stored = unpackDeployment(await pending.json());
  const manifest = stored.files;
  const hashes = [...new Set(Object.values(manifest).map(([sha2562]) => sha2562))];
  const missing = await findMissing(c.env.DB, teamId, hashes);
  if (missing.length > 0) {
    throw new HttpError(409, `${missing.length} file(s) have not been uploaded yet.`, {
      missing: missing.slice(0, 100)
    });
  }
  if (!deployment.blobsCounted) {
    try {
      await countDeployment(c.env.DB, teamId, deployment.id, hashes, { verify: true });
    } catch (e) {
      const gone = await findMissing(c.env.DB, teamId, hashes);
      if (gone.length === 0) throw e;
      throw new HttpError(409, `${gone.length} file(s) have not been uploaded yet.`, { missing: gone.slice(0, 100) });
    }
  }
  await c.env.ROUTES.put(manifestKey(deployment.id), packDeployment(stored));
  const writeHostnames = /* @__PURE__ */ __name(async (settings2) => {
    await c.env.ROUTES.put(hostKey(deployment.hostname), JSON.stringify(hostRecord(settings2, deployment.id, false)));
    if (deployment.target !== "production") return;
    const production = hostRecord(settings2, deployment.id, true);
    await c.env.ROUTES.put(hostKey(`${project.name}.${domain}`), JSON.stringify(production));
    await pointDomains(c, project.id, production);
  }, "writeHostnames");
  await writeHostnames(project);
  const readyAt = Date.now();
  if (deployment.target === "production") {
    await db.update(projects).set({ productionDeploymentId: deployment.id }).where(eq(projects.id, project.id));
  }
  await db.update(deployments).set({ status: "ready", readyAt }).where(eq(deployments.id, deployment.id));
  const settings = await db.query.projects.findFirst({ where: eq(projects.id, project.id) });
  if (settings && protectionDiffers(settings, project)) await writeHostnames(settings);
  await c.env.BUCKET.delete(pendingManifestKey(deployment.id));
  const productionDeploymentId = deployment.target === "production" ? deployment.id : project.productionDeploymentId;
  return c.json({
    deployment: present(c, { ...deployment, status: "ready", readyAt }, { name: project.name, productionDeploymentId })
  });
});
deploymentRoutes.get("/:id", async (c) => {
  const db = c.get("db");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, c.get("principal").teamId))
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (!project) throw new HttpError(404, "Deployment not found.");
  return c.json({ deployment: present(c, deployment, project) });
});
deploymentRoutes.delete("/:id", async (c) => {
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, teamId))
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (project?.productionDeploymentId === deployment.id) {
    throw new HttpError(409, "This is the production deployment. Promote another deployment first.");
  }
  await c.env.ROUTES.delete(hostKey(deployment.hostname));
  await deleteDeploymentRow(c.env, deployment);
  await c.env.ROUTES.delete(manifestKey(deployment.id));
  await c.env.BUCKET.delete(pendingManifestKey(deployment.id));
  return c.json({ ok: true });
});
deploymentRoutes.post("/:id/promote", async (c) => {
  const domain = deployDomain(c);
  const db = c.get("db");
  const { teamId } = c.get("principal");
  const deployment = await db.query.deployments.findFirst({
    where: and(eq(deployments.id, c.req.param("id")), eq(deployments.teamId, teamId))
  });
  if (!deployment) throw new HttpError(404, "Deployment not found.");
  checkScope(c, deployment.projectId);
  const project = await db.query.projects.findFirst({ where: eq(projects.id, deployment.projectId) });
  if (!project) throw new HttpError(404, "Deployment not found.");
  if (deployment.status !== "ready") {
    throw new HttpError(409, "Only a ready deployment can be promoted to production.");
  }
  const point = /* @__PURE__ */ __name(async (settings2) => {
    const record = hostRecord(settings2, deployment.id, true);
    await c.env.ROUTES.put(hostKey(`${project.name}.${domain}`), JSON.stringify(record));
    await pointDomains(c, project.id, record);
  }, "point");
  await point(project);
  await db.update(projects).set({ productionDeploymentId: deployment.id }).where(eq(projects.id, project.id));
  const settings = await db.query.projects.findFirst({ where: eq(projects.id, project.id) });
  if (settings && protectionDiffers(settings, project)) await point(settings);
  return c.json({
    deployment: present(c, deployment, { name: project.name, productionDeploymentId: deployment.id })
  });
});
projectRoutes.put("/:name/retention", async (c) => {
  const project = await findProject(c);
  const body = await c.req.json().catch(() => null);
  const days = body?.previewDays;
  if (days !== null && (typeof days !== "number" || !Number.isInteger(days) || days < 1 || days > MAX_RETENTION_DAYS)) {
    throw new HttpError(
      400,
      `previewDays must be a whole number from 1 to ${MAX_RETENTION_DAYS}, or null to keep previews.`
    );
  }
  await c.get("db").update(projects).set({ previewRetentionDays: days }).where(eq(projects.id, project.id));
  return c.json({ retention: { previewDays: days } });
});
addEnvRoutes(projectRoutes, findProject);
addProtectionRoutes(projectRoutes, findProject);
var blobRoutes = new Hono3();
blobRoutes.put("/:sha256", async (c) => {
  const sha2562 = c.req.param("sha256");
  if (!isSha256(sha2562)) throw new HttpError(400, "The blob address must be a lowercase hex sha256.");
  const { teamId } = c.get("principal");
  const declared = Number(c.req.header("content-length"));
  if (!Number.isInteger(declared) || declared < 0) throw new HttpError(411, "Content-Length is required.");
  if (declared > MAX_FILE_SIZE_BYTES) throw new HttpError(413, "The file is too large.");
  const body = await c.req.arrayBuffer();
  if (body.byteLength > MAX_FILE_SIZE_BYTES) throw new HttpError(413, "The file is too large.");
  if (await sha256Hex(body) !== sha2562) throw new HttpError(400, "The uploaded bytes do not match the sha256.");
  if (!await storeBlob(c.env, c.get("db"), teamId, sha2562, body)) {
    c.header("retry-after", "5");
    throw new HttpError(503, "This file is being cleaned up on the server. Try again in a few seconds.");
  }
  return c.json({ ok: true }, 201);
});

// ../api/src/github.ts
async function verifyWebhookSignature(secret, body, header) {
  const match2 = /^sha256=([0-9a-f]{64})$/.exec(header ?? "");
  if (!match2) return false;
  const hex = match2[1];
  const signature = new Uint8Array(32);
  for (let i = 0; i < 32; i++) signature[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );
  return crypto.subtle.verify("HMAC", key, signature, body);
}
__name(verifyWebhookSignature, "verifyWebhookSignature");
var githubRoutes = new Hono3();
githubRoutes.post("/webhook", async (c) => {
  const secret = c.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(501, "No GitHub App is configured on this server.");
  const body = await c.req.arrayBuffer();
  if (!await verifyWebhookSignature(secret, body, c.req.header("x-hub-signature-256"))) {
    throw new HttpError(401, "The webhook signature is not valid.");
  }
  const event = c.req.header("x-github-event") ?? "unknown";
  if (event === "ping") return c.json({ ok: true, event });
  return c.json({ ok: true, event, handled: false }, 202);
});

// ../api/src/mcp.ts
var PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
var SERVER_VERSION = "0.1.0";
var MAX_INLINE_FILES = 200;
var MAX_INLINE_BYTES = 2 * 1024 * 1024;
var INSTRUCTIONS = `Virga hosts websites on Cloudflare. A project has deployments; each deployment has its own address, and one of them is the production deployment.
- Use list_projects and get_project to look before changing anything.
- deploy_site uploads a small static site given as files. For a real project, build it and run the "virga" command line tool instead; this tool is for small sites an agent writes itself.
- A deployment is a preview unless production is true. promote_deployment makes an existing deployment the production one, which is also how to roll back.
- Environment variable values can be set but are never returned.
- Removing a project or a deployment cannot be undone. Ask the person first.`;
var ToolError = class extends Error {
  static {
    __name(this, "ToolError");
  }
};
var text2 = /* @__PURE__ */ __name((value, name) => {
  if (typeof value !== "string" || value.length === 0) throw new ToolError(`${name} is required.`);
  return value;
}, "text");
var seg = /* @__PURE__ */ __name((value, name) => {
  const part = text2(value, name);
  if (part === "." || part === "..") throw new ToolError(`${name} is not valid.`);
  return encodeURIComponent(part);
}, "seg");
var str = /* @__PURE__ */ __name((description) => ({ type: "string", description }), "str");
var PROJECT = str("The project's name.");
var TARGETS = {
  type: "array",
  items: { type: "string", enum: ["production", "preview", "development"] },
  description: "Environments the value applies to. Defaults to all three."
};
var object = /* @__PURE__ */ __name((properties, required = []) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false
}), "object");
var TOOLS = [
  {
    name: "whoami",
    title: "Who am I",
    description: "The team and user this access token belongs to, and the domain sites are served under.",
    inputSchema: object({}),
    annotations: { readOnlyHint: true },
    run: /* @__PURE__ */ __name(async (_args, api2) => ({ ...await api2("GET", "/v1/me"), server: await api2("GET", "/v1/meta") }), "run")
  },
  {
    name: "list_projects",
    title: "List projects",
    description: "Every project of the team, with its production address.",
    inputSchema: object({}),
    annotations: { readOnlyHint: true },
    run: /* @__PURE__ */ __name((_args, api2) => api2("GET", "/v1/projects"), "run")
  },
  {
    name: "get_project",
    title: "Get a project",
    description: "One project with its recent deployments, custom domains and connected repositories.",
    inputSchema: object({ project: PROJECT }, ["project"]),
    annotations: { readOnlyHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("GET", `/v1/projects/${seg(args.project, "project")}`), "run")
  },
  {
    name: "create_project",
    title: "Create a project",
    description: "Create an empty project. Deploying to a new name creates the project too, so this is rarely needed.",
    inputSchema: object({ name: str("Lowercase letters, digits and hyphens.") }, ["name"]),
    run: /* @__PURE__ */ __name((args, api2) => api2("POST", "/v1/projects", { name: text2(args.name, "name") }), "run")
  },
  {
    name: "remove_project",
    title: "Remove a project",
    description: "Remove a project with all its deployments, domains and variables. Its addresses stop working. This cannot be undone.",
    inputSchema: object({ project: PROJECT }, ["project"]),
    annotations: { destructiveHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("DELETE", `/v1/projects/${seg(args.project, "project")}`), "run")
  },
  {
    name: "deploy_site",
    title: "Deploy a small site",
    description: `Deploy a static site given as files, and return its address. At most ${MAX_INLINE_FILES} files and ${MAX_INLINE_BYTES / 1024 / 1024} MB in all. The site needs an /index.html. A preview unless production is true.`,
    inputSchema: object(
      {
        project: PROJECT,
        production: { type: "boolean", description: "Make this the production deployment. Default false." },
        files: {
          type: "array",
          description: "The site's files.",
          items: object(
            {
              path: str('Path within the site, starting with "/", for example "/index.html".'),
              content: str("The file's content."),
              encoding: {
                type: "string",
                enum: ["utf8", "base64"],
                description: "Default utf8. Use base64 for images."
              }
            },
            ["path", "content"]
          )
        },
        routing: {
          type: "object",
          description: "Optional redirects, rewrites, headers, cleanUrls and trailingSlash, in the syntax of vercel.json."
        }
      },
      ["project", "files"]
    ),
    run: deploySite
  },
  {
    name: "get_deployment",
    title: "Get a deployment",
    description: "One deployment: its status, address, and the commit it came from if known.",
    inputSchema: object({ deployment: str("The deployment's id.") }, ["deployment"]),
    annotations: { readOnlyHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("GET", `/v1/deployments/${seg(args.deployment, "deployment")}`), "run")
  },
  {
    name: "promote_deployment",
    title: "Promote a deployment to production",
    description: "Point the project's production address and its custom domains at an existing deployment. Promoting an earlier deployment is how to roll back.",
    inputSchema: object({ deployment: str("The deployment's id.") }, ["deployment"]),
    annotations: { idempotentHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("POST", `/v1/deployments/${seg(args.deployment, "deployment")}/promote`), "run")
  },
  {
    name: "remove_deployment",
    title: "Remove a deployment",
    description: "Remove one deployment; its address stops working. The production deployment cannot be removed.",
    inputSchema: object({ deployment: str("The deployment's id.") }, ["deployment"]),
    annotations: { destructiveHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("DELETE", `/v1/deployments/${seg(args.deployment, "deployment")}`), "run")
  },
  {
    name: "add_domain",
    title: "Add a custom domain",
    description: "Serve the project's production deployment on a domain. The domain must also be routed to the Virga Worker on Cloudflare, which this tool cannot do.",
    inputSchema: object({ project: PROJECT, domain: str("For example www.example.com.") }, ["project", "domain"]),
    run: /* @__PURE__ */ __name((args, api2) => api2("POST", `/v1/projects/${seg(args.project, "project")}/domains`, { hostname: text2(args.domain, "domain") }), "run")
  },
  {
    name: "remove_domain",
    title: "Remove a custom domain",
    description: "Stop serving the project on a domain.",
    inputSchema: object({ project: PROJECT, domain: str("The domain to remove.") }, ["project", "domain"]),
    annotations: { destructiveHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("DELETE", `/v1/projects/${seg(args.project, "project")}/domains/${seg(args.domain, "domain")}`), "run")
  },
  {
    name: "set_retention",
    title: "Set how long previews are kept",
    description: "Remove the project's preview deployments automatically once they are older than a number of days. The deployment production serves, and deployments made as production, are never removed this way. Removed deployments cannot be brought back.",
    inputSchema: object(
      {
        project: PROJECT,
        previewDays: { type: ["integer", "null"], description: "1 to 3650, or null to keep previews for good." }
      },
      ["project", "previewDays"]
    ),
    annotations: { destructiveHint: true, idempotentHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("PUT", `/v1/projects/${seg(args.project, "project")}/retention`, { previewDays: args.previewDays ?? null }), "run")
  },
  {
    name: "set_protection",
    title: "Set password protection",
    description: `Ask visitors for a password before they see the project's deployments. "previews" covers every deployment address and leaves the production address and custom domains open; "all" covers every address; "off" removes it. A password of at least 8 characters is needed to turn it on.`,
    inputSchema: object(
      {
        project: PROJECT,
        mode: { type: "string", enum: ["off", "previews", "all"] },
        password: str("Leave out to keep the current password.")
      },
      ["project", "mode"]
    ),
    annotations: { idempotentHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("PUT", `/v1/projects/${seg(args.project, "project")}/protection`, {
      mode: text2(args.mode, "mode"),
      ...typeof args.password === "string" ? { password: args.password } : {}
    }), "run")
  },
  {
    name: "list_env",
    title: "List environment variables",
    description: "The names of a project's environment variables and where each applies. Values are never returned.",
    inputSchema: object({ project: PROJECT }, ["project"]),
    annotations: { readOnlyHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("GET", `/v1/projects/${seg(args.project, "project")}/env`), "run")
  },
  {
    name: "set_env",
    title: "Set an environment variable",
    description: "Set a variable for a project's builds, replacing any value it had.",
    inputSchema: object(
      { project: PROJECT, key: str("The variable's name."), value: str("Its value."), targets: TARGETS },
      ["project", "key", "value"]
    ),
    annotations: { idempotentHint: true },
    run: /* @__PURE__ */ __name((args, api2) => {
      if (typeof args.value !== "string") throw new ToolError("value is required.");
      return api2("PUT", `/v1/projects/${seg(args.project, "project")}/env`, {
        key: text2(args.key, "key"),
        value: args.value,
        ...args.targets === void 0 ? {} : { targets: args.targets }
      });
    }, "run")
  },
  {
    name: "remove_env",
    title: "Remove an environment variable",
    description: "Remove a variable from every environment of a project.",
    inputSchema: object({ project: PROJECT, key: str("The variable's name.") }, ["project", "key"]),
    annotations: { destructiveHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("DELETE", `/v1/projects/${seg(args.project, "project")}/env/${seg(args.key, "key")}`), "run")
  },
  {
    name: "connect_repository",
    title: "Connect a GitHub repository",
    description: "Let the workflows of a GitHub repository deploy to the project without a stored token. With productionBranch, only that branch may deploy to production.",
    inputSchema: object(
      {
        project: PROJECT,
        repository: str("owner/name on GitHub."),
        productionBranch: str("Optional. For example main.")
      },
      ["project", "repository"]
    ),
    annotations: { idempotentHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2("POST", `/v1/projects/${seg(args.project, "project")}/repositories`, {
      repo: text2(args.repository, "repository"),
      ...typeof args.productionBranch === "string" ? { productionBranch: args.productionBranch } : {}
    }), "run")
  },
  {
    name: "disconnect_repository",
    title: "Disconnect a GitHub repository",
    description: "Stop a repository's workflows from deploying to the project.",
    inputSchema: object({ project: PROJECT, repository: str("owner/name on GitHub.") }, ["project", "repository"]),
    annotations: { destructiveHint: true },
    run: /* @__PURE__ */ __name((args, api2) => api2(
      "DELETE",
      `/v1/projects/${seg(args.project, "project")}/repositories?repo=${seg(args.repository, "repository")}`
    ), "run")
  }
];
function decodeBase64(value) {
  try {
    return Uint8Array.from(atob(value), (ch) => ch.charCodeAt(0));
  } catch {
    throw new ToolError("A file marked base64 is not valid base64.");
  }
}
__name(decodeBase64, "decodeBase64");
async function deploySite(args, api2) {
  const project = text2(args.project, "project");
  if (!Array.isArray(args.files) || args.files.length === 0) throw new ToolError("files must list at least one file.");
  if (args.files.length > MAX_INLINE_FILES) {
    throw new ToolError(`At most ${MAX_INLINE_FILES} files can be sent this way. Use the virga command line tool.`);
  }
  const files = [];
  let total = 0;
  for (const file of args.files) {
    const path = text2(file?.path, "files[].path");
    if (typeof file.content !== "string") throw new ToolError(`${path}: content is required.`);
    const bytes = file.encoding === "base64" ? decodeBase64(file.content) : new TextEncoder().encode(file.content);
    total += bytes.byteLength;
    if (total > MAX_INLINE_BYTES) {
      throw new ToolError(
        `The files are larger than ${MAX_INLINE_BYTES / 1024 / 1024} MB in all. Use the virga command line tool.`
      );
    }
    files.push({ path, sha256: await sha256Hex(bytes.buffer), size: bytes.byteLength, bytes });
  }
  const created = await api2("POST", "/v1/deployments", {
    project,
    target: args.production === true ? "production" : "preview",
    files: files.map(({ path, sha256: sha2562, size }) => ({ path, sha256: sha2562, size })),
    ...args.routing === void 0 ? {} : { routing: args.routing }
  });
  const id = created.deployment.id;
  const missing = new Set(created.missing);
  for (const file of files) {
    if (!missing.delete(file.sha256)) continue;
    await api2("PUT", `/v1/blobs/${file.sha256}`, void 0, { bytes: file.bytes.buffer });
  }
  const done = await api2("POST", `/v1/deployments/${id}/finalize`);
  return { ...done, warnings: created.warnings };
}
__name(deploySite, "deploySite");
var rpcError = /* @__PURE__ */ __name((id, code, message) => ({
  jsonrpc: "2.0",
  id: id ?? null,
  error: { code, message }
}), "rpcError");
function addMcpRoute(app) {
  app.post("/mcp", async (c) => {
    const origin = c.req.header("origin");
    if (origin && origin !== new URL(c.req.url).origin) {
      return c.json(rpcError(null, -32600, "Cross-origin request refused."), 403);
    }
    const authorization = c.req.header("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      return c.json(rpcError(null, -32001, "An access token is required: Authorization: Bearer <token>."), 401, {
        "www-authenticate": "Bearer"
      });
    }
    const message = await c.req.json().catch(() => null);
    if (!message || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") {
      return c.json(rpcError(null, -32600, "Expected one JSON-RPC 2.0 request."), 400);
    }
    const { id, method } = message;
    const params = message.params ?? {};
    if (id === void 0) return c.body(null, 202);
    const result = /* @__PURE__ */ __name((value) => c.json({ jsonrpc: "2.0", id, result: value }), "result");
    switch (method) {
      case "initialize": {
        try {
          await internalApi(app, c, authorization)("GET", "/v1/me");
        } catch {
          return c.json(rpcError(id, -32001, "The access token is not valid."), 401, { "www-authenticate": "Bearer" });
        }
        const asked = params.protocolVersion;
        return result({
          protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "virga", title: "Virga", version: SERVER_VERSION },
          instructions: INSTRUCTIONS
        });
      }
      case "ping":
        return result({});
      case "tools/list":
        return result({ tools: TOOLS.map(({ run: _run, ...tool }) => tool) });
      case "tools/call": {
        const tool = TOOLS.find((candidate) => candidate.name === params.name);
        if (!tool) return c.json(rpcError(id, -32602, `Unknown tool: ${String(params.name)}`));
        const args = params.arguments ?? {};
        try {
          const value = await tool.run(args, internalApi(app, c, authorization));
          return result({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });
        } catch (e) {
          const reason = e instanceof ToolError ? e.message : "The tool failed unexpectedly.";
          if (!(e instanceof ToolError)) console.error(e);
          return result({ content: [{ type: "text", text: reason }], isError: true });
        }
      }
      default:
        return c.json(rpcError(id, -32601, `Method not found: ${method}`));
    }
  });
  app.all("/mcp", (c) => c.json(rpcError(null, -32600, "Send JSON-RPC messages with POST."), 405, { allow: "POST" }));
}
__name(addMcpRoute, "addMcpRoute");
function internalApi(app, c, authorization) {
  const base = new URL(c.req.url).origin;
  return async (method, path, body, raw2) => {
    const headers = { authorization };
    let payload;
    if (raw2) {
      payload = raw2.bytes;
      headers["content-length"] = String(raw2.bytes.byteLength);
    } else if (body !== void 0) {
      payload = JSON.stringify(body);
      headers["content-type"] = "application/json";
    }
    const response = await app.fetch(
      new Request(base + path, { method, headers, body: payload }),
      c.env,
      c.executionCtx
    );
    const json2 = await response.json().catch(() => null);
    if (!response.ok) {
      const message = json2?.error?.message;
      throw new ToolError(message ?? `The server answered ${response.status}.`);
    }
    return json2 ?? {};
  };
}
__name(internalApi, "internalApi");

// ../api/src/oidc.ts
var ISSUER = "https://token.actions.githubusercontent.com";
var JWKS_URL = `${ISSUER}/.well-known/jwks`;
var JWKS_TTL_MS = 60 * 60 * 1e3;
var ACTIONS_TOKEN_TTL_MS = 15 * 60 * 1e3;
var CLOCK_SKEW_S = 60;
var jwksCache = null;
async function signingKey(kid) {
  const load = /* @__PURE__ */ __name(async () => {
    const res = await fetch(JWKS_URL, { headers: { accept: "application/json", "user-agent": "virga" } });
    if (!res.ok) throw new HttpError(502, "Could not fetch GitHub's signing keys.");
    const body = await res.json();
    jwksCache = { keys: Array.isArray(body.keys) ? body.keys : [], fetchedAt: Date.now() };
  }, "load");
  if (!jwksCache || Date.now() - jwksCache.fetchedAt > JWKS_TTL_MS) await load();
  let key = jwksCache?.keys.find((k) => k.kid === kid);
  if (!key && jwksCache && Date.now() - jwksCache.fetchedAt > 60 * 1e3) {
    await load();
    key = jwksCache?.keys.find((k) => k.kid === kid);
  }
  return key ?? null;
}
__name(signingKey, "signingKey");
function decodeSegment(segment) {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(segment.length / 4) * 4, "=");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
__name(decodeSegment, "decodeSegment");
async function verifyActionsToken(token, audience) {
  const refuse = /* @__PURE__ */ __name(() => {
    throw new HttpError(401, "The GitHub Actions identity token is not valid for this server.");
  }, "refuse");
  const parts = token.split(".");
  if (parts.length !== 3 || token.length > 8192) return refuse();
  let header;
  let claims;
  let signature;
  try {
    header = JSON.parse(new TextDecoder().decode(decodeSegment(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(decodeSegment(parts[1])));
    signature = decodeSegment(parts[2]);
  } catch {
    return refuse();
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string") return refuse();
  const jwk = await signingKey(header.kid);
  if (jwk?.kty !== "RSA") return refuse();
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, signed)) return refuse();
  const now = Math.floor(Date.now() / 1e3);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== ISSUER) return refuse();
  if (!audiences.includes(audience)) return refuse();
  if (typeof claims.exp !== "number" || claims.exp < now - CLOCK_SKEW_S) return refuse();
  if (typeof claims.nbf === "number" && claims.nbf > now + CLOCK_SKEW_S) return refuse();
  if (typeof claims.repository !== "string" || claims.repository.length === 0) return refuse();
  if (typeof claims.repository_id !== "string" || !/^\d{1,20}$/.test(claims.repository_id)) return refuse();
  return {
    repository: claims.repository.toLowerCase(),
    repositoryId: claims.repository_id,
    sha: typeof claims.sha === "string" ? claims.sha : "",
    ref: typeof claims.ref === "string" ? claims.ref : ""
  };
}
__name(verifyActionsToken, "verifyActionsToken");
var actionsAuthRoutes = new Hono3();
actionsAuthRoutes.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  if (typeof body?.token !== "string" || typeof body.project !== "string") {
    throw new HttpError(400, "token and project are required.");
  }
  const claims = await verifyActionsToken(body.token, new URL(c.req.url).origin);
  const db = c.get("db");
  const notConnected = new HttpError(
    403,
    `The repository ${claims.repository} is not connected to the project "${body.project}". Connect it with: virga git connect ${claims.repository} --project ${body.project}`
  );
  const project = await db.query.projects.findFirst({ where: eq(projects.name, body.project) });
  if (!project) throw notConnected;
  const link = await db.query.projectRepositories.findFirst({
    where: and(eq(projectRepositories.projectId, project.id), eq(projectRepositories.repo, claims.repository))
  });
  if (!link) throw notConnected;
  if (!link.repoId) {
    await db.update(projectRepositories).set({ repoId: claims.repositoryId }).where(and(eq(projectRepositories.projectId, project.id), eq(projectRepositories.repo, claims.repository)));
  } else if (link.repoId !== claims.repositoryId) {
    throw new HttpError(
      403,
      `${claims.repository} is not the repository that was connected to "${project.name}" under that name. Disconnect and connect it again if this is intended.`
    );
  }
  const previewOnly = Boolean(link.productionBranch) && claims.ref !== `refs/heads/${link.productionBranch}`;
  const now = Date.now();
  await db.delete(apiTokens).where(and(eq(apiTokens.teamId, project.teamId), isNotNull(apiTokens.expiresAt), lt(apiTokens.expiresAt, now)));
  const token = `vrg_${randomToken()}`;
  const expiresAt = now + ACTIONS_TOKEN_TTL_MS;
  await db.insert(apiTokens).values({
    id: randomId(),
    teamId: project.teamId,
    userId: null,
    name: `GitHub Actions: ${claims.repository}`.slice(0, 80),
    tokenHash: await sha256Hex(token),
    createdAt: now,
    expiresAt,
    scopeProjectId: project.id,
    scopeRepo: claims.repository,
    scopePreviewOnly: previewOnly
  });
  return c.json({ token, expiresAt, project: project.name, repository: claims.repository, previewOnly }, 201);
});

// ../api/src/openapi.ts
var json = /* @__PURE__ */ __name((schema, description = "OK") => ({
  description,
  content: { "application/json": { schema } }
}), "json");
var ref = /* @__PURE__ */ __name((name) => ({ $ref: `#/components/schemas/${name}` }), "ref");
var error = /* @__PURE__ */ __name((description) => json(ref("Error"), description), "error");
var idParam = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "string" }
};
var unauthorized = { "401": error("Missing or invalid token.") };
var openapi = {
  openapi: "3.1.0",
  info: {
    title: "Virga API",
    version: "0.1.0",
    description: "The control-plane API used by the Virga CLI and dashboard. It is not stable yet and may change without notice before 1.0.",
    license: { name: "AGPL-3.0-only", identifier: "AGPL-3.0-only" }
  },
  servers: [{ url: "/", description: "This Virga server" }],
  security: [{ bearer: [] }],
  tags: [{ name: "Server" }, { name: "Sign-in" }, { name: "Projects" }, { name: "Deployments" }, { name: "Tokens" }],
  paths: {
    "/v1/openapi.json": {
      get: {
        tags: ["Server"],
        summary: "This document",
        security: [],
        responses: { "200": json({ type: "object" }) }
      }
    },
    "/v1/meta": {
      get: {
        tags: ["Server"],
        summary: "How this server is set up",
        security: [],
        responses: { "200": json(ref("Meta")) }
      }
    },
    "/v1/me": {
      get: {
        tags: ["Server"],
        summary: "Who the caller is",
        responses: { "200": json(ref("Me")), ...unauthorized }
      }
    },
    "/v1/auth/github": {
      get: {
        tags: ["Sign-in"],
        summary: "Start GitHub sign-in (browser redirect)",
        security: [],
        responses: {
          "302": { description: "Redirect to GitHub." },
          "501": error("GitHub sign-in is not configured.")
        }
      }
    },
    "/v1/auth/github/callback": {
      get: {
        tags: ["Sign-in"],
        summary: "Finish GitHub sign-in and set the session cookie",
        security: [],
        parameters: [
          { name: "code", in: "query", required: true, schema: { type: "string" } },
          { name: "state", in: "query", required: true, schema: { type: "string" } }
        ],
        responses: {
          "302": { description: "Signed in; redirect to the dashboard." },
          "400": error("The sign-in could not be verified."),
          "403": error("Sign-ups are closed on this server."),
          "502": error("GitHub refused the sign-in.")
        }
      }
    },
    "/v1/github/webhook": {
      post: {
        tags: ["Sign-in"],
        summary: "Receive a GitHub App webhook delivery",
        description: "Called by GitHub, not by you. Authenticated by the X-Hub-Signature-256 header, which is checked against the app's webhook secret.",
        security: [],
        responses: {
          "200": json(ref("Ok"), "A ping was received."),
          "202": json(ref("Ok"), "The event was accepted; nothing acts on it yet."),
          "401": error("The signature is not valid."),
          "501": error("No GitHub App is configured.")
        }
      }
    },
    "/v1/mcp": {
      post: {
        tags: ["Agents"],
        summary: "Model Context Protocol endpoint for AI agents",
        description: "Takes one JSON-RPC 2.0 message per request (streamable HTTP transport, without sessions or a server stream) and answers with JSON. Each tool is carried out through this API with the caller's token, so it can do what that token may do and nothing more. Connect an MCP client to this address with an Authorization header.",
        requestBody: {
          required: true,
          content: {
            "application/json": { schema: { type: "object", description: "A JSON-RPC 2.0 request or notification." } }
          }
        },
        responses: {
          "200": json({ type: "object", description: "A JSON-RPC 2.0 response." }),
          "202": { description: "A notification was accepted; there is no body." },
          "400": error("Not a JSON-RPC 2.0 message."),
          "401": error("No access token, or one that is not valid."),
          "403": error("A cross-origin request.")
        }
      }
    },
    "/v1/auth/github-actions": {
      post: {
        tags: ["Sign-in"],
        summary: "Exchange a GitHub Actions identity token for a short-lived deploy token",
        description: "Send the OpenID Connect token GitHub Actions issues to a workflow, requested with this server's origin as its audience. If the token is genuine and its repository is connected to the project, the answer is a token that lasts fifteen minutes and can only deploy to that project.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["token", "project"],
                properties: { token: { type: "string" }, project: { type: "string" } }
              }
            }
          }
        },
        responses: {
          "201": json({
            type: "object",
            required: ["token", "expiresAt", "project", "repository", "previewOnly"],
            properties: {
              previewOnly: { type: "boolean" },
              token: { type: "string" },
              expiresAt: { type: "integer" },
              project: { type: "string" },
              repository: { type: "string" }
            }
          }),
          "400": error("token and project are required."),
          "401": error("The identity token is not valid for this server."),
          "403": error(
            "The repository is not connected to the project, or is no longer the repository that was connected."
          )
        }
      }
    },
    "/v1/auth/logout": {
      post: {
        tags: ["Sign-in"],
        summary: "End the browser session",
        security: [],
        responses: { "200": json(ref("Ok")) }
      }
    },
    "/v1/projects": {
      get: {
        tags: ["Projects"],
        summary: "List the team's projects",
        responses: {
          "200": json({
            type: "object",
            required: ["projects"],
            properties: { projects: { type: "array", items: ref("Project") } }
          }),
          ...unauthorized
        }
      },
      post: {
        tags: ["Projects"],
        summary: "Create an empty project",
        description: "Optional: deploying to a new name creates the project too.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["name"], properties: { name: { type: "string" } } }
            }
          }
        },
        responses: {
          "201": json({ type: "object", required: ["project"], properties: { project: ref("Project") } }),
          "400": error("The name is not valid, or is reserved."),
          ...unauthorized,
          "409": error("The name is taken.")
        }
      }
    },
    "/v1/projects/{name}/retention": {
      put: {
        tags: ["Projects"],
        summary: "Set how long the project keeps preview deployments",
        description: "Ready preview deployments older than this are removed by the hourly clean-up, at most 50 a run. The deployment production serves, and deployments made as production, are never removed this way.",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["previewDays"],
                properties: {
                  previewDays: {
                    type: ["integer", "null"],
                    minimum: 1,
                    maximum: 3650,
                    description: "Null keeps previews for good."
                  }
                }
              }
            }
          }
        },
        responses: {
          "200": json({
            type: "object",
            required: ["retention"],
            properties: {
              retention: {
                type: "object",
                required: ["previewDays"],
                properties: { previewDays: { type: ["integer", "null"] } }
              }
            }
          }),
          "400": error("previewDays is not valid."),
          ...unauthorized,
          "404": error("No such project in this team.")
        }
      }
    },
    "/v1/projects/{name}/protection": {
      get: {
        tags: ["Projects"],
        summary: "Whether the project's deployments ask visitors for a password",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json({ type: "object", required: ["protection"], properties: { protection: ref("Protection") } }),
          ...unauthorized,
          "404": error("No such project in this team.")
        }
      },
      put: {
        tags: ["Projects"],
        summary: "Turn password protection on or off, or change its password",
        description: 'With "previews", every deployment address asks for the password, and the production address and custom domains do not. With "all", every address does. The password is stored only as a salted, stretched key. A change reaches visitors within about a minute.',
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["mode"],
                properties: {
                  mode: { type: "string", enum: ["off", "previews", "all"] },
                  password: {
                    type: "string",
                    minLength: 8,
                    maxLength: 200,
                    description: "Required to turn protection on. Leave out to keep the password there is."
                  }
                }
              }
            }
          }
        },
        responses: {
          "200": json({
            type: "object",
            required: ["protection", "hostnames"],
            properties: {
              protection: ref("Protection"),
              hostnames: { type: "integer", description: "How many addresses were updated." }
            }
          }),
          "400": error("The mode or the password is not valid."),
          ...unauthorized,
          "404": error("No such project in this team.")
        }
      }
    },
    "/v1/projects/{name}/env": {
      get: {
        tags: ["Projects"],
        summary: "List the project's environment variables",
        description: "Values are included only with values=true. A token limited to previews is not given production's variables.",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "target", in: "query", schema: { type: "string", enum: ["production", "preview", "development"] } },
          { name: "values", in: "query", schema: { type: "string", enum: ["true"] } }
        ],
        responses: {
          "200": json({
            type: "object",
            required: ["env"],
            properties: { env: { type: "array", items: ref("EnvVar") } }
          }),
          "400": error("The target is not valid."),
          ...unauthorized,
          "403": error("This token may not read production's variables."),
          "404": error("No such project in this team."),
          "501": error("The server has no VIRGA_ENV_KEY secret.")
        }
      },
      put: {
        tags: ["Projects"],
        summary: "Set a variable for one or more targets",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["key", "value"],
                properties: {
                  key: { type: "string" },
                  value: { type: "string" },
                  targets: {
                    type: "array",
                    items: { type: "string", enum: ["production", "preview", "development"] },
                    description: "Defaults to all three."
                  }
                }
              }
            }
          }
        },
        responses: {
          "200": json({
            type: "object",
            required: ["ok", "key", "targets", "created"],
            properties: {
              ok: { type: "boolean" },
              key: { type: "string" },
              targets: { type: "array", items: { type: "string" } },
              created: { type: "boolean" }
            }
          }),
          "400": error("The name, value or targets are not valid."),
          ...unauthorized,
          "404": error("No such project in this team."),
          "501": error("The server has no VIRGA_ENV_KEY secret.")
        }
      }
    },
    "/v1/projects/{name}/env/{key}": {
      delete: {
        tags: ["Projects"],
        summary: "Remove a variable, from one target or from all",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "key", in: "path", required: true, schema: { type: "string" } },
          { name: "target", in: "query", schema: { type: "string", enum: ["production", "preview", "development"] } }
        ],
        responses: {
          "200": json(ref("Ok")),
          "400": error("The target is not valid."),
          ...unauthorized,
          "404": error("No such project or variable.")
        }
      }
    },
    "/v1/projects/{name}/repositories": {
      post: {
        tags: ["Projects"],
        summary: "Let a GitHub repository's workflows deploy to the project without a stored token",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["repo"],
                properties: {
                  repo: { type: "string", description: "owner/name" },
                  productionBranch: {
                    type: ["string", "null"],
                    description: "If set, only this branch may deploy to production; other branches get previews."
                  }
                }
              }
            }
          }
        },
        responses: {
          "201": json({
            type: "object",
            required: ["repository"],
            properties: { repository: { type: "object", properties: { repo: { type: "string" } } } }
          }),
          "400": error("The repository name is not valid."),
          ...unauthorized,
          "404": error("No such project in this team.")
        }
      },
      delete: {
        tags: ["Projects"],
        summary: "Disconnect a repository; tokens issued to it stop working at once",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "repo", in: "query", required: true, schema: { type: "string" }, description: "owner/name" }
        ],
        responses: {
          "200": json(ref("Ok")),
          "400": error("The repository name is not valid."),
          ...unauthorized,
          "404": error("No such project, or the repository is not connected to it.")
        }
      }
    },
    "/v1/projects/{name}/domains": {
      get: {
        tags: ["Projects"],
        summary: "List a project's custom domains",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json({
            type: "object",
            required: ["domains"],
            properties: { domains: { type: "array", items: ref("Domain") } }
          }),
          ...unauthorized,
          "404": error("No such project in this team.")
        }
      },
      post: {
        tags: ["Projects"],
        summary: "Serve the project's production deployment on a custom domain",
        description: "Records the domain. The hostname must also be routed to the Virga Worker by whoever runs the install.",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", required: ["hostname"], properties: { hostname: { type: "string" } } }
            }
          }
        },
        responses: {
          "201": json({ type: "object", required: ["domain"], properties: { domain: ref("Domain") } }),
          "400": error("The hostname is not valid, or is reserved."),
          ...unauthorized,
          "404": error("No such project in this team."),
          "409": error("The domain is already in use.")
        }
      }
    },
    "/v1/projects/{name}/domains/{hostname}": {
      delete: {
        tags: ["Projects"],
        summary: "Remove a custom domain from a project",
        parameters: [
          { name: "name", in: "path", required: true, schema: { type: "string" } },
          { name: "hostname", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          "200": json(ref("Ok")),
          ...unauthorized,
          "404": error("No such project, or the domain is not on it.")
        }
      }
    },
    "/v1/projects/{name}": {
      get: {
        tags: ["Projects"],
        summary: "One project and its 50 most recent deployments",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json({
            type: "object",
            required: ["project", "deployments", "domains", "repositories"],
            properties: {
              project: ref("Project"),
              deployments: { type: "array", items: ref("Deployment") },
              domains: { type: "array", items: ref("Domain") },
              repositories: {
                type: "array",
                items: {
                  type: "object",
                  required: ["repo", "productionBranch", "createdAt"],
                  properties: {
                    repo: { type: "string" },
                    productionBranch: { type: ["string", "null"] },
                    createdAt: { type: "integer" }
                  }
                }
              }
            }
          }),
          ...unauthorized,
          "404": error("No such project in this team.")
        }
      },
      delete: {
        tags: ["Projects"],
        summary: "Remove a project, its deployments and its domains",
        description: "Every address of the project stops working and its name becomes free.",
        parameters: [{ name: "name", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": json(ref("Ok")),
          ...unauthorized,
          "404": error("No such project in this team.")
        }
      }
    },
    "/v1/deployments": {
      post: {
        tags: ["Deployments"],
        summary: "Step 1: declare a deployment's files",
        description: "Creates the project on first use. The answer lists the hashes that still have to be uploaded with PUT /v1/blobs/{sha256}.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: ref("NewDeployment") } }
        },
        responses: {
          "201": json(
            {
              type: "object",
              required: ["deployment", "missing"],
              properties: {
                deployment: ref("Deployment"),
                missing: { type: "array", items: { type: "string" }, description: "Hashes not uploaded yet." },
                warnings: {
                  type: "array",
                  items: { type: "string" },
                  description: "Routing rules that were skipped, and why."
                }
              }
            },
            "Created"
          ),
          "400": error("A bad project name, target or file list."),
          ...unauthorized,
          "409": error("The project name is taken, or the server has no deploy domain.")
        }
      }
    },
    "/v1/blobs/{sha256}": {
      put: {
        tags: ["Deployments"],
        summary: "Step 2: upload one file, addressed by its SHA-256",
        parameters: [
          {
            name: "sha256",
            in: "path",
            required: true,
            schema: { type: "string", pattern: "^[0-9a-f]{64}$" }
          }
        ],
        requestBody: {
          required: true,
          content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } }
        },
        responses: {
          "201": json(ref("Ok"), "Stored"),
          "400": error("The bytes do not match the hash."),
          ...unauthorized,
          "411": error("Content-Length is required."),
          "413": error("Larger than 25 MB."),
          "503": error("The server is deleting an unused copy of this file. Try again in a few seconds.")
        }
      }
    },
    "/v1/deployments/{id}/finalize": {
      post: {
        tags: ["Deployments"],
        summary: "Step 3: make the deployment reachable",
        parameters: [idParam],
        responses: {
          "200": json(ref("DeploymentResult")),
          ...unauthorized,
          "404": error("No such deployment in this team."),
          "409": error("Some files have not been uploaded yet.")
        }
      }
    },
    "/v1/deployments/{id}/promote": {
      post: {
        tags: ["Deployments"],
        summary: "Point production at this deployment",
        description: "Promotes a preview, or rolls back to an earlier deployment. No files move.",
        parameters: [idParam],
        responses: {
          "200": json(ref("DeploymentResult")),
          ...unauthorized,
          "404": error("No such deployment in this team."),
          "409": error("The deployment is not ready.")
        }
      }
    },
    "/v1/deployments/{id}": {
      get: {
        tags: ["Deployments"],
        summary: "One deployment",
        parameters: [idParam],
        responses: {
          "200": json(ref("DeploymentResult")),
          ...unauthorized,
          "404": error("No such deployment in this team.")
        }
      },
      delete: {
        tags: ["Deployments"],
        summary: "Remove a deployment",
        description: "Its address stops working. The deployment production serves cannot be removed.",
        parameters: [idParam],
        responses: {
          "200": json(ref("Ok")),
          ...unauthorized,
          "404": error("No such deployment in this team."),
          "409": error("It is the production deployment.")
        }
      }
    },
    "/v1/tokens": {
      get: {
        tags: ["Tokens"],
        summary: "List the team's access tokens (never their values)",
        responses: {
          "200": json({
            type: "object",
            required: ["tokens"],
            properties: { tokens: { type: "array", items: ref("Token") } }
          }),
          ...unauthorized
        }
      },
      post: {
        tags: ["Tokens"],
        summary: "Create an access token",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: { name: { type: "string", minLength: 1, maxLength: 80 } }
              }
            }
          }
        },
        responses: {
          "201": json(
            {
              allOf: [
                ref("Token"),
                {
                  type: "object",
                  required: ["token"],
                  properties: { token: { type: "string", description: "Shown once. Store it now." } }
                }
              ]
            },
            "Created"
          ),
          "400": error("The name is missing or too long."),
          ...unauthorized
        }
      }
    },
    "/v1/tokens/{id}": {
      delete: {
        tags: ["Tokens"],
        summary: "Revoke an access token",
        parameters: [idParam],
        responses: { "200": json(ref("Ok")), ...unauthorized, "404": error("No such token in this team.") }
      }
    }
  },
  components: {
    securitySchemes: {
      bearer: {
        type: "http",
        scheme: "bearer",
        description: "An access token (`vrg_...`) or the server's bootstrap token."
      }
    },
    schemas: {
      Ok: { type: "object", required: ["ok"], properties: { ok: { type: "boolean" } } },
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: {
            type: "object",
            required: ["message"],
            properties: { message: { type: "string", description: "Written for the person using the CLI." } }
          }
        }
      },
      Meta: {
        type: "object",
        required: ["deployDomain", "githubLogin"],
        properties: {
          deployDomain: { type: ["string", "null"] },
          githubLogin: { type: "boolean" },
          envVars: { type: "boolean", description: "Whether environment variables can be stored." },
          placeholderSecrets: {
            type: "boolean",
            description: "A secret still holds the repository's example value, which the server refuses to use."
          },
          githubApp: {
            type: ["object", "null"],
            properties: { slug: { type: "string" } }
          }
        }
      },
      Me: {
        type: "object",
        required: ["via", "team", "user"],
        properties: {
          via: { enum: ["bootstrap", "token", "session"] },
          team: {
            type: ["object", "null"],
            properties: { id: { type: "string" }, slug: { type: "string" }, name: { type: "string" } }
          },
          user: {
            type: ["object", "null"],
            properties: {
              id: { type: "string" },
              login: { type: "string" },
              name: { type: ["string", "null"] },
              avatarUrl: { type: ["string", "null"] }
            }
          }
        }
      },
      EnvVar: {
        type: "object",
        required: ["key", "target", "updatedAt"],
        properties: {
          key: { type: "string" },
          target: { type: "string", enum: ["production", "preview", "development"] },
          updatedAt: { type: "integer" },
          value: { type: "string", description: "Only with values=true." }
        }
      },
      Project: {
        type: "object",
        required: ["id", "name", "createdAt", "productionUrl"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          createdAt: { type: "integer", description: "Unix milliseconds." },
          productionUrl: { type: ["string", "null"] },
          git: { oneOf: [ref("GitMeta"), { type: "null" }] },
          productionDeploymentId: { type: ["string", "null"] },
          protection: { type: "string", enum: ["off", "previews", "all"] },
          previewRetentionDays: { type: ["integer", "null"] }
        }
      },
      Protection: {
        type: "object",
        required: ["mode"],
        properties: { mode: { type: "string", enum: ["off", "previews", "all"] } }
      },
      ManifestFile: {
        type: "object",
        required: ["path", "sha256", "size"],
        properties: {
          path: { type: "string", description: "URL path of the file, starting with /." },
          sha256: { type: "string", pattern: "^[0-9a-f]{64}$" },
          size: { type: "integer", minimum: 0, maximum: 26214400 }
        }
      },
      NewDeployment: {
        type: "object",
        required: ["project", "files"],
        properties: {
          project: { type: "string", description: "Lowercase letters, digits and single hyphens; at most 40." },
          target: { enum: ["preview", "production"], default: "preview" },
          files: { type: "array", minItems: 1, maxItems: 2e4, items: ref("ManifestFile") },
          git: ref("GitMeta"),
          routing: ref("Routing")
        }
      },
      Routing: {
        type: "object",
        description: "Routing rules, with the names and meaning they have in a vercel.json. Rules that cannot be honoured yet are skipped and reported in the response's warnings.",
        properties: {
          cleanUrls: { type: "boolean" },
          trailingSlash: { type: "boolean" },
          redirects: { type: "array", items: { type: "object" } },
          rewrites: { type: "array", items: { type: "object" } },
          headers: { type: "array", items: { type: "object" } }
        }
      },
      Domain: {
        type: "object",
        required: ["hostname", "createdAt"],
        properties: { hostname: { type: "string" }, createdAt: { type: "integer" } }
      },
      GitMeta: {
        type: "object",
        description: "Where the files came from. Reported by the client and not verified.",
        required: ["repo", "sha", "ref"],
        properties: {
          repo: { type: "string", description: "owner/name on GitHub." },
          sha: { type: "string", description: "Full lowercase commit hash." },
          ref: { type: "string", description: "Branch or tag name." }
        }
      },
      Deployment: {
        type: "object",
        required: [
          "id",
          "project",
          "target",
          "status",
          "url",
          "current",
          "productionUrl",
          "fileCount",
          "totalSize",
          "createdAt",
          "readyAt",
          "git"
        ],
        properties: {
          id: { type: "string" },
          project: { type: "string" },
          target: { enum: ["preview", "production"] },
          status: { enum: ["uploading", "ready", "failed"] },
          url: { type: "string", description: "The deployment's own permanent address." },
          current: { type: "boolean", description: "True for the deployment production serves now." },
          productionUrl: { type: ["string", "null"] },
          fileCount: { type: "integer" },
          totalSize: { type: "integer" },
          createdAt: { type: "integer" },
          readyAt: { type: ["integer", "null"] }
        }
      },
      DeploymentResult: {
        type: "object",
        required: ["deployment"],
        properties: { deployment: ref("Deployment") }
      },
      Token: {
        type: "object",
        required: ["id", "name", "createdAt"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          createdAt: { type: "integer" },
          lastUsedAt: { type: ["integer", "null"] }
        }
      }
    }
  }
};

// ../api/src/index.ts
function createApi() {
  const app = new Hono3().basePath("/v1");
  app.use(async (c, next) => {
    c.set("db", createDb(c.env.DB));
    await next();
  });
  app.onError((err, c) => {
    if (err instanceof HttpError) {
      return c.json({ error: { message: err.message, ...err.details } }, err.status);
    }
    console.error(err);
    return c.json({ error: { message: "Internal error." } }, 500);
  });
  app.notFound((c) => c.json({ error: { message: "Not found." } }, 404));
  app.get("/openapi.json", (c) => c.json(openapi));
  app.get(
    "/meta",
    (c) => c.json({
      deployDomain: c.env.DEPLOY_DOMAIN?.trim().toLowerCase() || null,
      githubLogin: Boolean(c.env.GITHUB_CLIENT_ID && c.env.GITHUB_CLIENT_SECRET),
      githubApp: c.env.GITHUB_APP_SLUG ? { slug: c.env.GITHUB_APP_SLUG } : null,
      envVars: encryptionConfigured(c.env, c.req.url),
      // True when a secret still holds the example value from the repository,
      // which this server refuses to use. The dashboard says so on the login page.
      placeholderSecrets: !isLocalRequest(c.req.url) && [c.env.VIRGA_BOOTSTRAP_TOKEN, c.env.VIRGA_ENV_KEY].some(
        (value) => Boolean(value) && isPlaceholderSecret(value)
      )
    })
  );
  app.route("/auth/github-actions", actionsAuthRoutes);
  app.route("/auth", authRoutes);
  app.route("/github", githubRoutes);
  app.use("/me", requireAuth);
  app.get("/me", async (c) => {
    const db = c.get("db");
    const principal = c.get("principal");
    const team = await db.query.teams.findFirst({ where: eq(teams.id, principal.teamId) });
    const user = principal.userId ? await db.query.users.findFirst({ where: eq(users.id, principal.userId) }) : null;
    return c.json({
      via: principal.via,
      team: team ? { id: team.id, slug: team.slug, name: team.name } : null,
      user: user ? { id: user.id, login: user.login, name: user.name, avatarUrl: user.avatarUrl } : null
    });
  });
  addMcpRoute(app);
  for (const path of ["/tokens", "/projects", "/deployments", "/blobs"]) {
    app.use(path, requireAuth);
    app.use(`${path}/*`, requireAuth);
  }
  app.route("/tokens", tokenRoutes);
  app.route("/projects", projectRoutes);
  app.route("/deployments", deploymentRoutes);
  app.route("/blobs", blobRoutes);
  return app;
}
__name(createApi, "createApi");

// ../router/src/content-type.ts
var TYPES = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  json: "application/json; charset=utf-8",
  map: "application/json; charset=utf-8",
  webmanifest: "application/manifest+json; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  pdf: "application/pdf",
  wasm: "application/wasm",
  zip: "application/zip"
};
function contentTypeFor(path) {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  const ext = dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
  return TYPES[ext] ?? "application/octet-stream";
}
__name(contentTypeFor, "contentTypeFor");

// ../router/src/index.ts
var PROXY_MARK = "x-virga-proxied";
async function handleDeploymentRequest(request, env, hostname) {
  const host = await env.ROUTES.get(hostKey(hostname), { type: "json", cacheTtl: 60 });
  if (!host) return text3("Deployment not found", 404);
  if (!host.protect) return serve(request, env, hostname, host);
  const refused = await passwordGate(request, hostname, host.protect);
  if (refused) return refused;
  const response = await serve(request, env, hostname, host);
  const headers = new Headers(response.headers);
  const caching = headers.get("cache-control");
  if (caching) headers.set("cache-control", caching.replace(/\bpublic\b/gi, "private"));
  headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
__name(handleDeploymentRequest, "handleDeploymentRequest");
async function serve(request, env, hostname, host) {
  const readOnly = request.method === "GET" || request.method === "HEAD";
  const notAllowed = /* @__PURE__ */ __name(() => new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } }), "notAllowed");
  const stored = await env.ROUTES.get(manifestKey(host.deploymentId), { type: "json", cacheTtl: 3600 });
  if (!stored) return text3("Deployment not found", 404);
  const { files: manifest, routing } = unpackDeployment(stored);
  if (!readOnly && !routing?.rewrites.some((rule) => isExternalDestination(rule.to))) return notAllowed();
  const url = new URL(request.url);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return text3("Bad request", 400);
  }
  const rawPath = url.pathname;
  const redirect = /* @__PURE__ */ __name((location, status2 = 308) => {
    const target = location.includes("?") ? location : location + url.search;
    return new Response(null, { status: status2, headers: { location: target } });
  }, "redirect");
  const ruleRequest = {
    path: rawPath,
    host: hostname,
    header: /* @__PURE__ */ __name((name) => request.headers.get(name), "header"),
    query: /* @__PURE__ */ __name((name) => url.searchParams.get(name), "query"),
    cookie: /* @__PURE__ */ __name((name) => readCookie(request.headers.get("cookie"), name), "cookie")
  };
  if (routing) {
    for (const rule of routing.redirects) {
      const params = matchRule(rule, ruleRequest);
      if (params) return redirect(fillDestination(rule.to, params), rule.status);
    }
    const canonical = canonicalPath(rawPath, routing);
    if (canonical !== rawPath) return redirect(canonical);
  }
  let match2 = readOnly ? resolve(manifest, pathname, routing) : null;
  if (match2?.redirect) return redirect(rawPath + "/");
  if (!match2?.path && routing) {
    for (const rule of routing.rewrites) {
      const params = matchRule(rule, ruleRequest);
      if (!params) continue;
      if (isExternalDestination(rule.to)) {
        const proxied = await proxy(request, rule.to, params, url, hostname, env);
        return decorate(proxied, routing, ruleRequest, host.production);
      }
      if (!readOnly) return notAllowed();
      const destination = fillDestination(rule.to, params).split(/[?#]/)[0];
      let decoded;
      try {
        decoded = decodeURIComponent(destination);
      } catch {
        return text3("Bad request", 400);
      }
      match2 = resolve(manifest, decoded, routing);
      if (match2?.redirect) match2 = { path: decoded + "/index.html" };
      break;
    }
  }
  if (!readOnly) return notAllowed();
  let status = 200;
  let file = match2?.path;
  if (!file) {
    if (!manifest["/404.html"]) return text3("Not found", 404);
    file = "/404.html";
    status = 404;
  }
  const [sha2562] = manifest[file];
  const etag = `"${sha2562}"`;
  const headers = new Headers({
    "content-type": contentTypeFor(file),
    etag,
    // Always revalidate; the ETag is the content hash, so unchanged files
    // cost a 304 and a new deployment is visible immediately.
    "cache-control": "public, max-age=0, must-revalidate",
    "x-content-type-options": "nosniff"
  });
  if (routing) {
    for (const rule of routing.headers) {
      if (!matchRule(rule, ruleRequest)) continue;
      for (const [name, value] of rule.headers) headers.set(name, value);
    }
    headers.set("etag", etag);
  }
  if (!host.production) headers.set("x-robots-tag", "noindex");
  if (status === 200 && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  if (request.method === "HEAD") {
    headers.set("content-length", String(manifest[file][1]));
    return new Response(null, { status, headers });
  }
  const object2 = await env.BUCKET.get(blobKey(host.teamId, sha2562));
  if (!object2) return text3("Deployment file is missing from storage", 500);
  return new Response(object2.body, { status, headers });
}
__name(serve, "serve");
async function proxy(request, to, params, url, hostname, env) {
  if (request.headers.has(PROXY_MARK)) return text3("This address is rewritten in a loop", 508);
  const { origin, rest } = splitExternalDestination(to);
  let target;
  try {
    target = new URL(origin + fillDestination(rest, params));
  } catch {
    return text3("Bad request", 400);
  }
  if (target.origin !== new URL(origin).origin) return text3("Bad gateway", 502);
  const targetHost = target.hostname.toLowerCase();
  if (targetHost === hostname || targetHost === env.CONTROL_HOST?.trim().toLowerCase()) {
    return text3("This address is rewritten to a site it may not be sent to", 502);
  }
  for (const [name, value] of url.searchParams) {
    if (!target.searchParams.has(name)) target.searchParams.append(name, value);
  }
  const headers = new Headers(request.headers);
  headers.delete("host");
  const cookies = (headers.get("cookie") ?? "").split(";").filter((part) => part.split("=")[0]?.trim() !== PROTECTION_COOKIE).join(";").trim();
  if (cookies) headers.set("cookie", cookies);
  else headers.delete("cookie");
  headers.set(PROXY_MARK, "1");
  headers.set("x-forwarded-host", hostname);
  headers.set("x-forwarded-proto", url.protocol.replace(":", ""));
  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
  try {
    return await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : void 0,
      // A redirect from the other site is the visitor's to follow, not ours.
      redirect: "manual",
      ...hasBody ? { duplex: "half" } : {}
    });
  } catch {
    return text3("The site this address is rewritten to could not be reached", 502);
  }
}
__name(proxy, "proxy");
function decorate(response, routing, ruleRequest, production) {
  const headers = new Headers(response.headers);
  for (const rule of routing.headers) {
    if (!matchRule(rule, ruleRequest)) continue;
    for (const [name, value] of rule.headers) headers.set(name, value);
  }
  if (!production) headers.set("x-robots-tag", "noindex");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
__name(decorate, "decorate");
function canonicalPath(path, routing) {
  let result = path;
  if (routing.cleanUrls) {
    if (result.endsWith("/index.html")) result = result.slice(0, -"index.html".length);
    else if (result.endsWith(".html")) result = result.slice(0, -".html".length);
  }
  if (result === "/") return result;
  if (routing.trailingSlash === false && result.endsWith("/")) return result.replace(/\/+$/, "") || "/";
  if (routing.trailingSlash === true && !result.endsWith("/") && !/\.[^/]+$/.test(result)) return result + "/";
  return result;
}
__name(canonicalPath, "canonicalPath");
function resolve(manifest, pathname, routing = null) {
  if (pathname.endsWith("/")) {
    const index2 = pathname + "index.html";
    if (manifest[index2]) return { path: index2 };
    const page = pathname.slice(0, -1) + ".html";
    if (routing?.trailingSlash === true && pathname !== "/" && manifest[page]) return { path: page };
    return null;
  }
  if (manifest[pathname]) return { path: pathname };
  if (manifest[pathname + ".html"]) return { path: pathname + ".html" };
  if (manifest[pathname + "/index.html"]) {
    if (routing?.trailingSlash === false) return { path: pathname + "/index.html" };
    return { redirect: true };
  }
  return null;
}
__name(resolve, "resolve");
async function passwordGate(request, hostname, protect) {
  const url = new URL(request.url);
  const submitting = request.method === "POST" && url.pathname === PROTECTION_PATH;
  if (!submitting) {
    if (await hasAccess(readCookie(request.headers.get("cookie"), PROTECTION_COOKIE), protect, hostname)) return null;
    return passwordPage(hostname, url.pathname + url.search, false);
  }
  let password = "";
  let next = "/";
  try {
    const form = await request.formData();
    password = String(form.get("password") ?? "");
    next = String(form.get("next") ?? "/");
  } catch {
    return passwordPage(hostname, "/", true);
  }
  if (!/^\/(?![/\\])/.test(next) || next.startsWith(PROTECTION_PATH)) next = "/";
  if (!await verifyPassword(password, protect)) return passwordPage(hostname, next, true);
  const cookie = [
    `${PROTECTION_COOKIE}=${await accessCookieValue(protect, hostname)}`,
    "Path=/",
    `Max-Age=${PROTECTION_COOKIE_DAYS * 24 * 60 * 60}`,
    "HttpOnly",
    "SameSite=Lax",
    ...url.protocol === "https:" ? ["Secure"] : []
  ].join("; ");
  return new Response(null, {
    status: 303,
    headers: { location: next, "set-cookie": cookie, "cache-control": "no-store" }
  });
}
__name(passwordGate, "passwordGate");
var escapeHtml = /* @__PURE__ */ __name((value) => value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`), "escapeHtml");
function passwordPage(hostname, next, wrong) {
  const body = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Password required</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 15px/1.5 system-ui, sans-serif; background: Canvas; color: CanvasText; }
  form { width: min(22rem, calc(100vw - 3rem)); }
  h1 { font-size: 1.25rem; margin: 0 0 .25rem; }
  p { margin: 0 0 1.25rem; opacity: .7; overflow-wrap: anywhere; }
  label { display: block; font-weight: 600; margin-bottom: .375rem; }
  input, button { box-sizing: border-box; width: 100%; font: inherit; padding: .625rem .75rem; border-radius: .5rem; }
  input { border: 1px solid color-mix(in srgb, CanvasText 30%, transparent); background: Canvas; color: CanvasText; }
  button { margin-top: .75rem; border: 0; background: CanvasText; color: Canvas; font-weight: 600; cursor: pointer; }
  .error { color: #d92d20; opacity: 1; margin: .5rem 0 0; }
</style>
</head>
<body>
<form method="post" action="${PROTECTION_PATH}">
  <h1>Password required</h1>
  <p>${escapeHtml(hostname)} is protected.</p>
  <label for="password">Password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required autofocus${wrong ? ' aria-invalid="true" aria-describedby="error"' : ""}>
  ${wrong ? '<p class="error" id="error" role="alert">That password is not right.</p>' : ""}
  <input type="hidden" name="next" value="${escapeHtml(next)}">
  <button type="submit">Continue</button>
</form>
</body>
</html>`;
  return new Response(body, {
    status: 401,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      "x-frame-options": "DENY",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'"
    }
  });
}
__name(passwordPage, "passwordPage");
function readCookie(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const equals = part.indexOf("=");
    if (equals === -1) continue;
    if (part.slice(0, equals).trim() === name) return part.slice(equals + 1).trim();
  }
  return null;
}
__name(readCookie, "readCookie");
function text3(body, status) {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}
__name(text3, "text");

// src/index.ts
var api = createApi();
function isDeploymentHost(hostname, env) {
  const control = env.CONTROL_HOST?.trim().toLowerCase();
  if (control) return hostname !== control;
  const domain = env.DEPLOY_DOMAIN?.trim().toLowerCase();
  return Boolean(domain) && hostname.endsWith(`.${domain}`);
}
__name(isDeploymentHost, "isDeploymentHost");
var index_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const hostname = url.hostname.toLowerCase();
    if (isDeploymentHost(hostname, env)) {
      return handleDeploymentRequest(request, env, hostname);
    }
    if (url.pathname === "/v1" || url.pathname.startsWith("/v1/")) {
      return api.fetch(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
  /** Hourly: delete stored files that no deployment uses any more. */
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      collectGarbage(env).then(
        (report) => {
          if (report.counted + report.expired + report.retired + report.collected > 0) {
            console.log("clean-up", JSON.stringify(report));
          }
        },
        (e) => {
          console.error("clean-up failed:", e instanceof Error ? e.stack ?? e.message : String(e));
          throw e;
        }
      )
    );
  }
};
export {
  index_default as default,
  isDeploymentHost
};
//# sourceMappingURL=index.js.map
