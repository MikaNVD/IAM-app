'use strict';

const { executeHttpRequest } = require('@sap-cloud-sdk/http-client');

const DESTINATION = 'IAS_SCIM';
const HEADERS = {
  'Content-Type': 'application/scim+json',
  'Accept':       'application/json'
};

// ─────────────────────────────────────────────────────────────
//  FORMAT MAPPERS
//  Convert between our flat DB shape and IAS SCIM payloads.
// ─────────────────────────────────────────────────────────────

function toScimUser(user) {
  const body = {
    schemas: [
      'urn:ietf:params:scim:schemas:core:2.0:User',
      'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User'
    ],
    userName:  user.loginName,
    name: {
      familyName: user.lastName,
      givenName:  user.firstName || ''
    },
    emails:    [{ value: user.email, primary: true }],
    active:    user.status !== 'Inactive',
    userType:  user.userType || 'employee',
    'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User': {
      organization: user.company || ''
    }
  };

  if (user.validFrom) body.validFrom = user.validFrom;
  if (user.validTo)   body.validTo   = user.validTo;

  if (user.country || user.city) {
    body.addresses = [{
      type:     'work',
      country:  user.country  || undefined,
      locality: user.city     || undefined
    }];
  }

  return body;
}

function fromScimUser(scim) {
  const enterprise = scim['urn:ietf:params:scim:schemas:extension:enterprise:2.0:User'] || {};
  const address    = (scim.addresses || []).find(a => a.type === 'work') || {};
  const email      = (scim.emails    || []).find(e => e.primary) || (scim.emails || [])[0] || {};

  return {
    ID:         scim.id,
    lastName:   scim.name?.familyName  || '',
    firstName:  scim.name?.givenName   || null,
    email:      email.value            || '',
    userType:   scim.userType          || '',
    loginName:  scim.userName          || '',
    status:     scim.active === false  ? 'Inactive' : 'Active',
    validFrom:  scim.validFrom         || null,
    validTo:    scim.validTo           || null,
    company:    enterprise.organization || null,
    country:    address.country        || null,
    city:       address.locality       || null,
    iasVersion: scim.meta?.version     ?? null,
    syncedAt:   new Date().toISOString()
  };
}

function toScimGroup(group) {
  return {
    schemas: [
      'urn:ietf:params:scim:schemas:core:2.0:Group',
      'urn:sap:cloud:scim:schemas:extension:custom:2.0:Group'
    ],
    displayName: group.displayName,
    'urn:sap:cloud:scim:schemas:extension:custom:2.0:Group': {
      name:        group.name,
      description: group.description || ''
    }
  };
}

function fromScimGroup(scim) {
  const ext = scim['urn:sap:cloud:scim:schemas:extension:custom:2.0:Group'] || {};
  return {
    ID:          scim.id,
    name:        ext.name        || scim.displayName,
    displayName: scim.displayName,
    description: ext.description || null,
    iasVersion:  scim.meta?.version ?? null,
    syncedAt:    new Date().toISOString()
  };
}

// ─────────────────────────────────────────────────────────────
//  CORE HTTP HELPER
//  Wraps the Cloud SDK call and normalises IAS error responses.
// ─────────────────────────────────────────────────────────────

async function scim(method, path, data) {
  try {
    const res = await executeHttpRequest(
      { destinationName: DESTINATION },
      { method, url: path, data, headers: HEADERS }
    );
    return res.data || null;
  } catch (err) {
    const body   = err.response?.data;
    const detail = body?.detail
                || body?.Errors?.[0]?.description
                || err.message;
    const status = err.response?.status || 500;
    const error  = new Error(`IAS SCIM (${status}): ${detail}`);
    error.statusCode = status;
    throw error;
  }
}

// ─────────────────────────────────────────────────────────────
//  USER OPERATIONS
// ─────────────────────────────────────────────────────────────

async function createUser(userData) {
  const res = await scim('POST', '/Users', toScimUser(userData));
  return fromScimUser(res);
}

async function updateUser(iasId, userData) {
  const patch = {
    schemas:    ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
    Operations: [{ op: 'replace', value: toScimUser(userData) }]
  };
  const res = await scim('PATCH', `/Users/${iasId}`, patch);

  // IAS may return 204 with no body — fetch the record if so
  if (res?.id) return fromScimUser(res);
  const fetched = await scim('GET', `/Users/${iasId}`);
  return fromScimUser(fetched);
}

async function deleteUser(iasId) {
  await scim('DELETE', `/Users/${iasId}`);
}

// ─────────────────────────────────────────────────────────────
//  GROUP OPERATIONS
// ─────────────────────────────────────────────────────────────

async function createGroup(groupData) {
  const res = await scim('POST', '/Groups', toScimGroup(groupData));
  return fromScimGroup(res);
}

async function updateGroup(iasId, groupData) {
  const patch = {
    schemas:    ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
    Operations: [{
      op:    'replace',
      value: {
        displayName: groupData.displayName,
        'urn:sap:cloud:scim:schemas:extension:custom:2.0:Group': {
          description: groupData.description || ''
        }
      }
    }]
  };
  const res = await scim('PATCH', `/Groups/${iasId}`, patch);

  if (res?.id) return fromScimGroup(res);
  const fetched = await scim('GET', `/Groups/${iasId}`);
  return fromScimGroup(fetched);
}

async function deleteGroup(iasId) {
  await scim('DELETE', `/Groups/${iasId}`);
}

// ─────────────────────────────────────────────────────────────
//  MEMBERSHIP OPERATIONS
// ─────────────────────────────────────────────────────────────

async function addMember(groupIasId, userIasId) {
  const patch = {
    schemas:    ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
    Operations: [{
      op:    'add',
      path:  'members',
      value: [{ value: userIasId }]
    }]
  };
  await scim('PATCH', `/Groups/${groupIasId}`, patch);
}

async function removeMember(groupIasId, userIasId) {
  const patch = {
    schemas:    ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
    Operations: [{
      op:   'remove',
      path: `members[value eq "${userIasId}"]`
    }]
  };
  await scim('PATCH', `/Groups/${groupIasId}`, patch);
}

module.exports = {
  createUser, updateUser, deleteUser,
  createGroup, updateGroup, deleteGroup,
  addMember, removeMember
};