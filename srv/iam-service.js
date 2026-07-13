'use strict';

const cds = require('@sap/cds');
const ias  = require('./lib/ias-client');
const sync = require('./lib/sync');

module.exports = class IAMService extends cds.ApplicationService {

  async init() {

    const { Users, Groups } = this.entities;

    // ─────────────────────────────────────────────────────────
    //  USERS — BEFORE CREATE
    //  Validate required fields.
    //  Block ID in the payload (IAS assigns it).
    //  Force status = 'Active' regardless of what was sent.
    // ─────────────────────────────────────────────────────────
    this.before('CREATE', Users, req => {
      const d = req.data;

      if (d.ID)
        return req.error(400, 'User ID is assigned by IAS. Do not send it on creation.');

      if (!d.lastName?.trim())  return req.error(400, 'Last Name is required.');
      if (!d.email?.trim())     return req.error(400, 'Email is required.');
      if (!d.userType?.trim())  return req.error(400, 'User Type is required.');
      if (!d.loginName?.trim()) return req.error(400, 'Login Name is required.');

      // Enforce Active status on every new user — ignore whatever the client sent
      d.status = 'Active';
    });

    // ─────────────────────────────────────────────────────────
    //  USERS — CREATE
    //  1. Call IAS first.
    //  2. Write to HANA only after IAS confirms success.
    //  If IAS throws, HANA is never touched.
    // ─────────────────────────────────────────────────────────
    this.on('CREATE', Users, async req => {
      const created = await ias.createUser(req.data);
      await sync.syncUser(created);
      return created;
    });

    // ─────────────────────────────────────────────────────────
    //  USERS — BEFORE UPDATE
    //  Block ID mutation.
    //  Validate status is not empty and is a known value.
    //  Validate required fields if they appear in the payload.
    // ─────────────────────────────────────────────────────────
    this.before('UPDATE', Users, req => {
      const d = req.data;

      if ('ID' in d)
        return req.error(400, 'User ID cannot be changed.');

      if ('status' in d) {
        if (!d.status || !['Active', 'Inactive'].includes(d.status))
          return req.error(400, "Status must be 'Active' or 'Inactive' and cannot be empty.");
      }

      if ('lastName'  in d && !d.lastName?.trim())
        return req.error(400, 'Last Name cannot be empty.');
      if ('email'     in d && !d.email?.trim())
        return req.error(400, 'Email cannot be empty.');
      if ('userType'  in d && !d.userType?.trim())
        return req.error(400, 'User Type cannot be empty.');
      if ('loginName' in d && !d.loginName?.trim())
        return req.error(400, 'Login Name cannot be empty.');
    });

    // ─────────────────────────────────────────────────────────
    //  USERS — UPDATE
    //  Merge the incoming patch with the existing HANA record
    //  so IAS always receives a complete user representation.
    // ─────────────────────────────────────────────────────────
    this.on('UPDATE', Users, async req => {
      const { SELECT } = cds;
      const userID = req.params[0].ID;

      const existing = await this.run(SELECT.one.from(Users).where({ ID: userID }));
      if (!existing) return req.reject(404, `User '${userID}' not found.`);

      const merged = { ...existing, ...req.data, ID: userID };

      const updated = await ias.updateUser(userID, merged);
      await sync.syncUser({ ...updated, ID: userID });
      return updated;
    });

    // ─────────────────────────────────────────────────────────
    //  USERS — DELETE
    // ─────────────────────────────────────────────────────────
    this.on('DELETE', Users, async req => {
      const userID = req.params[0].ID;
      await ias.deleteUser(userID);
      await sync.removeUser(userID);
    });

    // ─────────────────────────────────────────────────────────
    //  USERS — ASSIGN TO GROUP  (bound action)
    //  URL: POST /Users('<id>')/IAMService.assignToGroup
    //  Body: { "groupID": "<group-id>" }
    // ─────────────────────────────────────────────────────────
    this.on('assignToGroup', Users, async req => {
      const userID  = req.params[0].ID;
      const groupID = req.data.groupID;

      if (!groupID) return req.reject(400, 'groupID is required.');

      await ias.addMember(groupID, userID);
      await sync.addMembership(groupID, userID);

      return `User ${userID} assigned to group ${groupID}.`;
    });

    // ─────────────────────────────────────────────────────────
    //  USERS — UNASSIGN FROM GROUP  (bound action)
    //  URL: POST /Users('<id>')/IAMService.unassignFromGroup
    //  Body: { "groupID": "<group-id>" }
    // ─────────────────────────────────────────────────────────
    this.on('unassignFromGroup', Users, async req => {
      const userID  = req.params[0].ID;
      const groupID = req.data.groupID;

      if (!groupID) return req.reject(400, 'groupID is required.');

      await ias.removeMember(groupID, userID);
      await sync.removeMembership(groupID, userID);

      return `User ${userID} unassigned from group ${groupID}.`;
    });

    // ─────────────────────────────────────────────────────────
    //  GROUPS — BEFORE CREATE
    // ─────────────────────────────────────────────────────────
    this.before('CREATE', Groups, req => {
      const d = req.data;

      if (d.ID)
        return req.error(400, 'Group ID is assigned by IAS. Do not send it on creation.');
      if (!d.name?.trim())
        return req.error(400, 'Name is required.');
      if (!d.displayName?.trim())
        return req.error(400, 'Display Name is required.');
    });

    // ─────────────────────────────────────────────────────────
    //  GROUPS — CREATE
    // ─────────────────────────────────────────────────────────
    this.on('CREATE', Groups, async req => {
      const created = await ias.createGroup(req.data);
      await sync.syncGroup(created);
      return created;
    });

    // ─────────────────────────────────────────────────────────
    //  GROUPS — BEFORE UPDATE
    //  Block name and ID mutation — both are immutable after
    //  creation. Block empty displayName.
    // ─────────────────────────────────────────────────────────
    this.before('UPDATE', Groups, req => {
      const d = req.data;

      if ('ID' in d)
        return req.error(400, 'Group ID cannot be changed.');
      if ('name' in d)
        return req.error(400, 'Group Name cannot be changed after creation.');
      if ('displayName' in d && !d.displayName?.trim())
        return req.error(400, 'Display Name cannot be empty.');
    });

    // ─────────────────────────────────────────────────────────
    //  GROUPS — UPDATE
    // ─────────────────────────────────────────────────────────
    this.on('UPDATE', Groups, async req => {
      const { SELECT } = cds;
      const groupID = req.params[0].ID;

      const existing = await this.run(SELECT.one.from(Groups).where({ ID: groupID }));
      if (!existing) return req.reject(404, `Group '${groupID}' not found.`);

      const merged = { ...existing, ...req.data, ID: groupID };

      const updated = await ias.updateGroup(groupID, merged);
      await sync.syncGroup({ ...updated, ID: groupID });
      return updated;
    });

    // ─────────────────────────────────────────────────────────
    //  GROUPS — DELETE
    // ─────────────────────────────────────────────────────────
    this.on('DELETE', Groups, async req => {
      const groupID = req.params[0].ID;
      await ias.deleteGroup(groupID);
      await sync.removeGroup(groupID);
    });

    // ─────────────────────────────────────────────────────────
    //  GROUPS — ADD MEMBER  (bound action)
    //  URL: POST /Groups('<id>')/IAMService.addMember
    //  Body: { "userID": "<user-id>" }
    // ─────────────────────────────────────────────────────────
    this.on('addMember', Groups, async req => {
      const groupID = req.params[0].ID;
      const userID  = req.data.userID;

      if (!userID) return req.reject(400, 'userID is required.');

      await ias.addMember(groupID, userID);
      await sync.addMembership(groupID, userID);

      return `User ${userID} added to group ${groupID}.`;
    });

    // ─────────────────────────────────────────────────────────
    //  GROUPS — REMOVE MEMBER  (bound action)
    //  URL: POST /Groups('<id>')/IAMService.removeMember
    //  Body: { "userID": "<user-id>" }
    // ─────────────────────────────────────────────────────────
    this.on('removeMember', Groups, async req => {
      const groupID = req.params[0].ID;
      const userID  = req.data.userID;

      if (!userID) return req.reject(400, 'userID is required.');

      await ias.removeMember(groupID, userID);
      await sync.removeMembership(groupID, userID);

      return `User ${userID} removed from group ${groupID}.`;
    });

    // Must be called last — lets CDS set up its own internal hooks
    await super.init();
  }
};