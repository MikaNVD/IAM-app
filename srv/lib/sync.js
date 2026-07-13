'use strict';

const cds = require('@sap/cds');

// ─────────────────────────────────────────────────────────────
//  All functions accept plain data objects and write to HANA.
//  cds.db is available here because sync functions are only
//  called from within service handlers, which run after the
//  application has fully started and cds.db is resolved.
// ─────────────────────────────────────────────────────────────

async function syncUser(userData) {
  await cds.db.run(
    UPSERT.into('iam.Users').entries(userData)
  );
  return userData;
}

async function syncGroup(groupData) {
  await cds.db.run(
    UPSERT.into('iam.Groups').entries(groupData)
  );
  return groupData;
}

async function removeUser(userID) {
  // Remove memberships first (FK constraint), then the user
  await cds.db.run(DELETE.from('iam.GroupMembers').where({ user_ID:  userID }));
  await cds.db.run(DELETE.from('iam.Users')       .where({ ID:       userID }));
}

async function removeGroup(groupID) {
  // Remove memberships first, then the group
  await cds.db.run(DELETE.from('iam.GroupMembers').where({ group_ID: groupID }));
  await cds.db.run(DELETE.from('iam.Groups')      .where({ ID:       groupID }));
}

async function addMembership(groupID, userID) {
  await cds.db.run(
    UPSERT.into('iam.GroupMembers').entries({
      group_ID: groupID,
      user_ID:  userID,
      addedAt:  new Date().toISOString()
    })
  );
}

async function removeMembership(groupID, userID) {
  await cds.db.run(
    DELETE.from('iam.GroupMembers').where({ group_ID: groupID, user_ID: userID })
  );
}

const { UPSERT, DELETE } = cds;

module.exports = {
  syncUser, syncGroup,
  removeUser, removeGroup,
  addMembership, removeMembership
};