using { iam } from '../db/schema';

// ─────────────────────────────────────────────────────────────
//  IAM Service
//  Single OData v4 service exposing Users, Groups, GroupMembers.
//  @requires: 'authenticated-user' means any valid IAS session
//  can reach this service. Fine-grained role checks are done
//  in the handlers.
// ─────────────────────────────────────────────────────────────

@requires: 'authenticated-user'
service IAMService @(path: '/odata/v4/iam') {

  // ── Users ──────────────────────────────────────────────────
  //  Full CRUD.
  //  Bound actions handle group membership from the user side.
  // ──────────────────────────────────────────────────────────
  entity Users as projection on iam.Users
  actions {
    // Adds this user as a member of the given group in IAS + HANA
    action assignToGroup     (groupID : String(64)) returns String;

    // Removes this user from the given group in IAS + HANA
    action unassignFromGroup (groupID : String(64)) returns String;
  };

  // ── Groups ─────────────────────────────────────────────────
  //  Full CRUD.
  //  Bound actions handle membership from the group side.
  // ──────────────────────────────────────────────────────────
  entity Groups as projection on iam.Groups
  actions {
    // Adds the given user as a member of this group in IAS + HANA
    action addMember    (userID : String(64)) returns String;

    // Removes the given user from this group in IAS + HANA
    action removeMember (userID : String(64)) returns String;
  };

  // ── GroupMembers ───────────────────────────────────────────
  //  Read-only via OData. Write operations only happen through
  //  the bound actions above — never directly on this entity.
  // ──────────────────────────────────────────────────────────
  @Capabilities.Insertable : false
  @Capabilities.Updatable  : false
  @Capabilities.Deletable  : false
  entity GroupMembers as projection on iam.GroupMembers;

}

// ─────────────────────────────────────────────────────────────
//  Field-level annotations
//  @mandatory   → UI renders field as required with validation
//  @Core.Computed    → field is set by the server, not the client
//  @Core.Immutable   → field can be set on create, never changed after
// ─────────────────────────────────────────────────────────────

annotate IAMService.Users with {
  ID        @title : 'User ID'
            @Core.Computed : true;        // assigned by IAS, never sent by client

  lastName  @title : 'Last Name'
            @mandatory;

  firstName @title : 'First Name';

  email     @title : 'Email'
            @mandatory;

  userType  @title : 'User Type'
            @mandatory;

  loginName @title : 'Login Name'
            @mandatory;

  status    @title : 'Status'
            @mandatory;                   // Active | Inactive — never empty

  validFrom @title : 'Valid From';
  validTo   @title : 'Valid To';
  company   @title : 'Company';
  country   @title : 'Country';
  city      @title : 'City';

  iasVersion @UI.Hidden : true;          // internal — not shown in any UI
  syncedAt   @UI.Hidden : true;
}

annotate IAMService.Groups with {
  ID          @title : 'Group ID'
              @Core.Computed : true;      // assigned by IAS

  name        @title : 'Name'
              @mandatory
              @Core.Immutable : true;     // set on create, never editable after

  displayName @title : 'Display Name'
              @mandatory;

  description @title : 'Description';

  iasVersion  @UI.Hidden : true;
  syncedAt    @UI.Hidden : true;
}

annotate IAMService.GroupMembers with {
  addedAt @title : 'Added At';
}