import { DataSource } from 'typeorm';
import type { UserContext } from '../auth/types/user-context.type';
import { AttachmentAccessService } from './attachment-access.service';
import type { Attachment } from './entities/attachment.entity';

const user = (overrides: Partial<UserContext> = {}) =>
  ({
    companyId: 'A',
    userId: 'owner',
    accessScope: 'COMPANY_ALL',
    permissions: ['WRKREQ:create', 'WRKREQ:read', 'WRKREQ:update'],
    ...overrides,
  }) as UserContext;
const group = (overrides: Partial<Attachment> = {}) =>
  ({
    companyId: 'A',
    attachmentId: 'group',
    refModule: 'WRKREQ',
    refId: 'document',
    createdBy: 'owner',
    ...overrides,
  }) as Attachment;

describe('attachment source access', () => {
  const query = jest.fn();
  const access = new AttachmentAccessService({
    query,
  } as unknown as DataSource);
  beforeEach(() => {
    query.mockReset();
    query.mockResolvedValue([
      {
        attachmentId: 'group',
        siteId: 'site',
        deptId: 'dept',
        status: 'D',
        createdBy: 'owner',
      },
    ]);
  });

  it('requires module permission even when a group UUID is known', async () => {
    query
      .mockResolvedValueOnce([{ attachmentId: 'group', status: 'D' }])
      .mockResolvedValueOnce([]);
    await expect(
      access.assert(user({ permissions: [] }), group(), 'read'),
    ).rejects.toThrow('permission');
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('requires the actual document attachment link', async () => {
    query.mockResolvedValue([
      { attachmentId: 'other', status: 'D', createdBy: 'owner' },
    ]);
    await expect(access.assert(user(), group(), 'read')).rejects.toThrow(
      'not linked',
    );
  });

  it('allows read but restricts mutation to the draft owner', async () => {
    await expect(
      access.assert(user({ userId: 'reader' }), group(), 'read'),
    ).resolves.toBeUndefined();
    await expect(
      access.assert(user({ userId: 'reader' }), group(), 'update'),
    ).rejects.toThrow('owner');
    query.mockResolvedValue([
      { attachmentId: 'group', status: 'C', createdBy: 'owner' },
    ]);
    await expect(access.assert(user(), group(), 'update')).rejects.toThrow(
      'draft',
    );
  });

  it('keeps an unbound group private to its creator', async () => {
    await expect(
      access.assert(user({ userId: 'reader' }), group({ refId: null }), 'read'),
    ).rejects.toThrow('creator');
    await expect(
      access.assert(user(), group({ refId: null }), 'update'),
    ).resolves.toBeUndefined();
    expect(query).not.toHaveBeenCalled();
  });

  it('checks descendant department membership for document reads', async () => {
    const scoped = user({ accessScope: 'OWN_DEPARTMENT', deptId: 'root' });
    query
      .mockResolvedValueOnce([
        { attachmentId: 'group', status: 'D', deptId: 'child' },
      ])
      .mockResolvedValueOnce([]);
    await expect(access.assert(scoped, group(), 'read')).rejects.toThrow(
      'department',
    );
  });

  it('lets an approval participant read the linked source attachment', async () => {
    query
      .mockResolvedValueOnce([
        { attachmentId: 'group', status: 'C', deptId: 'other' },
      ])
      .mockResolvedValueOnce([{ one: 1 }]);
    await expect(
      access.assert(
        user({
          userId: 'approver',
          permissions: [],
          accessScope: 'OWN_DEPARTMENT',
          deptId: 'root',
        }),
        group(),
        'read',
      ),
    ).resolves.toBeUndefined();
  });
});
