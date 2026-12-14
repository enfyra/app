import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  isMongoPrimaryKeyColumn,
  normalizeMongoPrimaryKeyColumn,
} from '../../app/utils/schema/mongo-primary-key'

const readAppSource = (relativePath: string) =>
  readFileSync(fileURLToPath(new URL(`../../app/${relativePath}`, import.meta.url)), 'utf8')

describe('mongo primary key schema helpers', () => {
  it('recognizes legacy and canonical Mongo primary key metadata', () => {
    expect(isMongoPrimaryKeyColumn({ name: 'id', isPrimary: true })).toBe(true)
    expect(isMongoPrimaryKeyColumn({ name: '_id', isPrimary: true })).toBe(true)
    expect(isMongoPrimaryKeyColumn({ name: '_id', isPrimary: false })).toBe(false)
    expect(isMongoPrimaryKeyColumn({ name: 'slug', isPrimary: true })).toBe(false)
  })

  it('normalizes Mongo primary key metadata to native _id objectId', () => {
    expect(
      normalizeMongoPrimaryKeyColumn({
        name: 'id',
        type: 'uuid',
        isPrimary: true,
        label: 'Primary key',
      }),
    ).toEqual({
      name: '_id',
      type: 'objectId',
      isPrimary: true,
      label: 'Primary key',
    })
  })

  it('derives id field names dynamically across settings, tree, audit, flow, and permission components', () => {
    const guardsDetail = readAppSource('pages/settings/guards/[id].vue')
    expect(guardsDetail).toContain(':item-key="getIdFieldName()"')
    expect(guardsDetail).toContain('`*,guard,users.${getIdFieldName()}`')

    const guardTree = readAppSource('components/guard/TreeNode.vue')
    expect(guardTree).toContain(':item-key="getIdFieldName()"')
    expect(guardTree).not.toContain('item-key="id"')

    const auditPage = readAppSource('pages/settings/audit.vue')
    expect(auditPage).toContain('`${getIdFieldName()},tableName')
    expect(auditPage).toContain('sort: `-${getIdFieldName()}`')

    const flowDetail = readAppSource('pages/settings/flows/[id].vue')
    expect(flowDetail).toContain('delete body[getIdFieldName()]')
    expect(flowDetail).toContain('sort: `-${idField}`')
    expect(flowDetail).toContain('fields=${getIdFieldName()},status')
    expect(flowDetail).toContain('{ [getIdFieldName()]: stepForm.value.parentId }')

    const fieldPermConfig = readAppSource('components/form/field-permission/Config.vue')
    expect(fieldPermConfig).toContain('`${getIdFieldName()},name`')
    expect(fieldPermConfig).toContain('`${getIdFieldName()},name,email`')

    const menuEditorItem = readAppSource('components/menu/MenuVisualEditorItem.vue')
    expect(menuEditorItem).toContain('[getIdFieldName()]: parentId')
    expect(menuEditorItem).toContain(':item-key="getIdFieldName()"')
  })
})
