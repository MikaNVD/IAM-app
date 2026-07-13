namespace iam;

// ─────────────────────────────────────────────
//  USERS
//  Mirrors the IAS user record.
//  ID is assigned by IAS — never generated here.
//  Status defaults to Active at DB level as a
//  safety net; the service handler also enforces it.
// ─────────────────────────────────────────────
entity Users {
  key ID          : String(64);           // IAS-assigned UUID — immutable
      lastName    : String(100) not null;
      firstName   : String(100);
      email       : String(255) not null;
      userType    : String(50)  not null; // e.g. employee | partner | public
      loginName   : String(100) not null;
      status      : String(10)  not null default 'Active'; // Active | Inactive
      validFrom   : Date;
      validTo     : Date;
      company     : String(200);
      country     : String(100);
      city        : String(100);
      iasVersion  : Integer64;            // mirrors IAS meta.version for conflict detection
      syncedAt    : Timestamp;            // when this record was last written from IAS
      memberships : Association to many GroupMembers
                      on memberships.user = $self;
}

// ─────────────────────────────────────────────
//  GROUPS
//  Mirrors the IAS group record.
//  Both ID and name are immutable after creation.
// ─────────────────────────────────────────────
entity Groups {
  key ID          : String(64);           // IAS-assigned UUID — immutable
      name        : String(100) not null; // machine-readable key — immutable after creation
      displayName : String(255) not null;
      description : String(1000);
      iasVersion  : Integer64;
      syncedAt    : Timestamp;
      members     : Association to many GroupMembers
                      on members.group = $self;
}

// ─────────────────────────────────────────────
//  GROUP MEMBERS
//  Join table between Users and Groups.
//  Mirrors IAS group membership.
//  Written only after a successful IAS SCIM patch.
// ─────────────────────────────────────────────
entity GroupMembers {
  key group   : Association to Groups;  // generates group_ID FK column
  key user    : Association to Users;   // generates user_ID FK column
      addedAt : Timestamp;
}