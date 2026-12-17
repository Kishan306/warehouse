import { sql } from "drizzle-orm";
import { 
    boolean,
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    text,
    timestamp,
    unique,
    uuid
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["admin", "staff"])
export const movementType = pgEnum("movement_type", ["allocate", "move", "remove"])

export const users = pgTable("users", {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("staff"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow()
})

export const warehouses = pgTable("warehouses", 
    {
        id: uuid("id").primaryKey().defaultRandom(),
        name: text("name").notNull(),
        location: text("location"),
        capacity: integer("capacity").notNull(),
        isActive: boolean("is_active").notNull().default(true),
        createdAt: timestamp("created_at").notNull().defaultNow(),
        updatedAt: timestamp("updated_at").notNull().defaultNow(),
    },
    (t) => [check("warehouses_capacity_positive", sql`${t.capacity} > 0`)]
)

export const storageSpaces = pgTable("storage_spaces",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        warehouseId: uuid("warehouse_id").notNull().references(() => warehouses.id, { onDelete: "restrict"}),
        code: text("code").notNull(),
        capacity: integer("capacity").notNull(),
        spaceType: text("space_type").notNull().default("general"),
        isActive: boolean("is_active").notNull().default(true),
        createdAt: timestamp("created_at").notNull().defaultNow(),
        updatedAt: timestamp("updated_at").notNull().defaultNow(),
    },
    (t) => [
        check("storage_spaces_capacity_positive", sql`${t.capacity} > 0`),
        unique("storage_spaces_warehouse_code_uq").on(t.warehouseId, t.code)
    ]
)

export const items = pgTable(
    "items",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        name: text("name").notNull(),
        sku: text("sku").notNull().unique(),
        totalQuantity: integer("total_quantity").notNull().default(0),
        requiredSpaceType: text("required_space_type").notNull().default("general"),
        isActive: boolean("is_active").notNull().default(true),
        createdAt: timestamp("created_at").notNull().defaultNow(),
        updatedAt: timestamp("updated_at").notNull().defaultNow(),
    },
    (t) => [ check("item_quantity_non_negative", sql`${t.totalQuantity} >= 0`)]
)

export const allocations = pgTable(
    "allocations",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        itemId: uuid("item_id").notNull().references(() => items.id, { onDelete: "cascade"}),
        spaceId: uuid("space_id").notNull().references(() => storageSpaces.id, { onDelete: "restrict"}),
        quantity: integer("quantity").notNull(),
        createdAt: timestamp("created_at").notNull().defaultNow(),
        updatedAt: timestamp("updated_at").notNull().defaultNow(),
    },
    (t) => [
        check("allocations_quantity_positive", sql`${t.quantity} > 0`),
        unique("allocations_item_space_uq").on(t.itemId, t.spaceId),
        index("allocations_space_index").on(t.spaceId)
    ]
)

export const stockMovements = pgTable(
    "stock_movements",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        itemId: uuid("item_id").references(() => items.id, { onDelete: "restrict"}),
        fromSpaceId: uuid("from_space_id").references(() => storageSpaces.id, { onDelete: "restrict"}),
        toSpaceId: uuid("to_space_id").references(() => storageSpaces.id, { onDelete: "restrict"}),
        quantity: integer("quantity").notNull(),
        type: movementType("type").notNull(),
        userId: uuid("user_id").references(() => users.id, { onDelete: "restrict"}),
        createdAt: timestamp("created_at").notNull().defaultNow(),
    }
)