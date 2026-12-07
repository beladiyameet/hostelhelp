# HostelHelp — Entity Relationship Diagram (Phase 3.1 — Final)

This diagram illustrates all 16 planned PostgreSQL tables, their keys, and their relationships with Supabase `auth.users`.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 private PII"
    PROFILES ||--|| PUBLIC_PROFILES : "1:1 safe display"
    CITIES ||--o{ COLLEGES : "has"
    CITIES ||--o{ PROPERTIES : "contains"
    CITIES ||--o{ PROFILES : "preferred_city"
    COLLEGES ||--o{ PROPERTIES : "nearby_college (same city)"
    COLLEGES ||--o{ PROFILES : "student_college (same city)"

    PROFILES ||--o{ PROPERTIES : "owns (owner_id)"
    PROPERTIES ||--o{ ROOM_OPTIONS : "offers"
    PROPERTIES ||--o{ PROPERTY_IMAGES : "has"
    PROPERTIES ||--o{ PROPERTY_AMENITIES : "has"
    AMENITIES ||--o{ PROPERTY_AMENITIES : "assigned_to"

    PROFILES ||--o{ FAVOURITES : "saves (seeker_id)"
    PROPERTIES ||--o{ FAVOURITES : "saved_in"

    PROFILES ||--o{ INQUIRIES : "submits (seeker_id)"
    PROFILES ||--o{ INQUIRIES : "receives (owner_id)"
    PROPERTIES ||--o{ INQUIRIES : "receives"
    ROOM_OPTIONS ||--o{ INQUIRIES : "optional_selected_room"

    INQUIRIES ||--|| CONVERSATIONS : "opens"
    PROPERTIES ||--o{ CONVERSATIONS : "subject_of"
    PROFILES ||--o{ CONVERSATIONS : "participates_seeker"
    PROFILES ||--o{ CONVERSATIONS : "participates_owner"
    CONVERSATIONS ||--o{ MESSAGES : "contains"
    PROFILES ||--o{ MESSAGES : "sends (sender_id)"

    PROPERTIES ||--o{ VERIFICATION_RECORDS : "audited_in"
    PROFILES ||--o{ VERIFICATION_RECORDS : "submitted_by"
    PROFILES ||--o{ VERIFICATION_RECORDS : "reviewed_by_admin"

    PROPERTIES ||--o{ REPORTS : "flagged_in"
    PROFILES ||--o{ REPORTS : "reported_by"
    PROFILES ||--o{ REPORTS : "reviewed_by_admin"

    PROFILES ||--o{ NOTIFICATIONS : "receives"

    AUTH_USERS {
        uuid id PK
        text email
    }

    PROFILES {
        uuid id PK,FK
        text full_name
        text email UK
        text phone
        text role
        text user_type
        uuid city_id FK
        uuid college_id FK
        boolean is_verified_owner
        boolean is_active
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }

    PUBLIC_PROFILES {
        uuid id PK,FK
        text display_name
        text host_display_name
        text avatar_url
        text user_type
        boolean is_verified_owner
        timestamptz created_at
        timestamptz updated_at
    }

    CITIES {
        uuid id PK
        text name
        text slug UK
        text state
        boolean is_launch_city
        boolean is_active
        integer display_order
    }

    COLLEGES {
        uuid id PK
        uuid city_id UK,FK
        text name
        text short_name
        text slug UK
        text locality
        numeric latitude
        numeric longitude
        boolean is_active
    }

    PROPERTIES {
        uuid id PK
        uuid owner_id FK
        uuid city_id FK
        uuid nearby_college_id FK
        text title
        text slug UK
        text property_type
        text gender_policy
        text locality
        numeric latitude
        numeric longitude
        boolean is_available
        text status
        boolean is_verified
        timestamptz archived_at
        timestamptz created_at
        timestamptz updated_at
    }

    ROOM_OPTIONS {
        uuid id PK
        uuid property_id FK
        text label
        text room_type
        integer sharing_capacity
        boolean is_ac
        boolean has_attached_bath
        integer monthly_rent_inr
        integer security_deposit_inr
        integer total_beds
        integer available_beds
        boolean is_available
        integer sort_order
        timestamptz archived_at
        timestamptz created_at
        timestamptz updated_at
    }

    PROPERTY_IMAGES {
        uuid id PK
        uuid property_id FK
        text storage_path UK
        boolean is_cover
        integer sort_order
        timestamptz created_at
    }

    AMENITIES {
        uuid id PK
        text name UK
        text slug UK
        text category
        text icon_name
        boolean is_active
    }

    PROPERTY_AMENITIES {
        uuid property_id PK,FK
        uuid amenity_id PK,FK
        text notes
        timestamptz created_at
    }

    FAVOURITES {
        uuid id PK
        uuid seeker_id FK
        uuid property_id FK
        timestamptz created_at
    }

    INQUIRIES {
        uuid id PK
        uuid property_id FK
        uuid room_option_id FK
        uuid seeker_id FK
        uuid owner_id FK
        date preferred_move_in_date
        integer occupant_count
        text status
        timestamptz created_at
        timestamptz updated_at
    }

    CONVERSATIONS {
        uuid id PK
        uuid inquiry_id UK,FK
        uuid property_id FK
        uuid seeker_id FK
        uuid owner_id FK
        timestamptz last_message_at
        integer seeker_unread_count
        integer owner_unread_count
    }

    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        uuid sender_id FK
        text body
        boolean is_read
        timestamptz created_at
    }

    VERIFICATION_RECORDS {
        uuid id PK
        uuid property_id FK
        uuid submitted_by FK
        uuid reviewed_by FK
        text decision
        jsonb checklist
        timestamptz reviewed_at
        timestamptz created_at
    }

    REPORTS {
        uuid id PK
        uuid property_id FK
        uuid reporter_id FK
        uuid reviewed_by FK
        text reason
        text status
        timestamptz created_at
        timestamptz updated_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        text type
        text entity_type
        uuid entity_id
        boolean is_read
        timestamptz created_at
    }
```

> **Diagram Notes**:
> - `properties(city_id, nearby_college_id)` and `profiles(city_id, college_id)` reference `colleges(city_id, id)` via composite FKs (`ON DELETE SET NULL` on the college column only).
> - `inquiries(property_id, room_option_id)` references `room_options(property_id, id)` (`ON DELETE RESTRICT`).
> - `conversations(inquiry_id, property_id, seeker_id, owner_id)` references `inquiries(id, property_id, seeker_id, owner_id)` (`ON DELETE RESTRICT`).
> - `reports.reporter_id` is nullable (`ON DELETE SET NULL`) for account anonymization, while RLS requires `reporter_id = auth.uid()` on insert.
> - Account retirement disables `auth.users` and anonymizes PII while historical records reference `profiles`; hard deletion happens only after retention allows.
> - See [database-design.md](./database-design.md) for full constraints, triggers, and retention rules.
