import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const hasUsers = await knex.schema.hasTable('users');
  if (!hasUsers) {
    await knex.schema.createTable('users', (t) => {
      t.increments('id').primary();
      t.string('email', 190).notNullable().unique();
      t.string('name', 120).notNullable();
      t.string('password_hash', 255).notNullable();
      t.string('role', 32).notNullable().defaultTo('admin');
      t.integer('failed_attempts').notNullable().defaultTo(0);
      t.datetime('locked_until').nullable();
      t.integer('session_version').notNullable().defaultTo(1);
      t.string('totp_secret', 128).nullable();
      t.boolean('totp_enabled').notNullable().defaultTo(false);
      t.string('reset_token_hash', 128).nullable();
      t.datetime('reset_expires_at').nullable();
      t.datetime('last_login_at').nullable();
      t.timestamps(true, true);
    });
  }

  if (!(await knex.schema.hasTable('customers'))) {
    await knex.schema.createTable('customers', (t) => {
      t.increments('id').primary();
      t.string('name', 150).notNullable();
      t.string('phone', 40).notNullable();
      t.string('email', 190).notNullable();
      t.string('street_address', 255).nullable();
      t.string('zip', 10).nullable();
      t.text('notes').nullable();
      t.timestamps(true, true);
      t.index(['phone'], 'idx_customers_phone');
      t.index(['email'], 'idx_customers_email');
    });
  }

  if (!(await knex.schema.hasTable('services'))) {
    await knex.schema.createTable('services', (t) => {
      t.increments('id').primary();
      t.string('slug', 120).notNullable().unique();
      t.string('title', 160).notNullable();
      t.string('short_title', 80).notNullable();
      t.string('category', 64).notNullable();
      t.text('summary').notNullable();
      t.text('hero_description').notNullable();
      t.decimal('starting_price', 10, 2).notNullable().defaultTo(0);
      t.text('features_json').notNullable();
      t.boolean('is_active').notNullable().defaultTo(true);
      t.integer('sort_order').notNullable().defaultTo(0);
      t.timestamps(true, true);
    });
  }

  if (!(await knex.schema.hasTable('leads'))) {
    await knex.schema.createTable('leads', (t) => {
      t.increments('id').primary();
      t.string('request_id', 32).notNullable().unique();
      t.integer('customer_id').unsigned().nullable().references('id').inTable('customers').onDelete('SET NULL');
      t.string('purpose', 64).notNullable();
      t.string('status', 32).notNullable().defaultTo('New');
      t.string('name', 150).notNullable();
      t.string('phone', 40).notNullable();
      t.string('email', 190).notNullable();
      t.string('street_address', 255).nullable();
      t.string('zip', 10).nullable();
      t.integer('panel_count').nullable();
      t.integer('roof_height').nullable();
      t.string('accessibility', 64).nullable();
      t.string('service_slug', 120).nullable();
      t.string('preferred_date', 32).nullable();
      t.string('preferred_time', 64).nullable();
      t.decimal('estimated_min', 10, 2).nullable();
      t.decimal('estimated_max', 10, 2).nullable();
      t.decimal('quoted_price', 10, 2).nullable();
      t.text('message').nullable();
      t.text('notes').nullable();
      t.string('leadsmart_status', 32).notNullable().defaultTo('pending');
      t.string('leadsmart_external_id', 120).nullable();
      t.integer('leadsmart_attempts').notNullable().defaultTo(0);
      t.text('leadsmart_last_error').nullable();
      t.string('submission_hash', 64).nullable();
      t.string('source', 64).notNullable().defaultTo('web_form');
      t.boolean('callback_pending').notNullable().defaultTo(true);
      t.timestamps(true, true);
      t.index(['status'], 'idx_leads_status');
      t.index(['submission_hash'], 'idx_leads_hash');
    });
  }

  if (!(await knex.schema.hasTable('bookings'))) {
    await knex.schema.createTable('bookings', (t) => {
      t.increments('id').primary();
      t.integer('lead_id').unsigned().notNullable().references('id').inTable('leads').onDelete('CASCADE');
      t.integer('customer_id').unsigned().nullable().references('id').inTable('customers').onDelete('SET NULL');
      t.string('service_slug', 120).notNullable();
      t.string('scheduled_date', 32).nullable();
      t.string('scheduled_time', 64).nullable();
      t.string('timezone', 64).notNullable().defaultTo('America/New_York');
      t.string('status', 32).notNullable().defaultTo('Pending');
      t.decimal('quoted_price', 10, 2).nullable();
      t.boolean('reminder_sent').notNullable().defaultTo(false);
      t.text('notes').nullable();
      t.timestamps(true, true);
    });
  }

  if (!(await knex.schema.hasTable('reviews'))) {
    await knex.schema.createTable('reviews', (t) => {
      t.increments('id').primary();
      t.integer('lead_id').unsigned().nullable().references('id').inTable('leads').onDelete('SET NULL');
      t.string('author_name', 120).notNullable();
      t.string('neighborhood', 120).nullable();
      t.string('zip', 10).nullable();
      t.integer('rating').notNullable();
      t.text('comment').notNullable();
      t.string('status', 32).notNullable().defaultTo('pending');
      t.boolean('is_verified').notNullable().defaultTo(false);
      t.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('pricing'))) {
    await knex.schema.createTable('pricing', (t) => {
      t.increments('id').primary();
      t.string('rule_key', 80).notNullable().unique();
      t.string('label', 160).notNullable();
      t.string('category', 64).notNullable();
      t.decimal('unit_price', 10, 2).notNullable().defaultTo(0);
      t.decimal('min_price', 10, 2).notNullable().defaultTo(0);
      t.decimal('multiplier', 6, 3).notNullable().defaultTo(1);
      t.text('description').nullable();
      t.boolean('is_owner_configured').notNullable().defaultTo(false);
      t.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('settings'))) {
    await knex.schema.createTable('settings', (t) => {
      t.string('setting_key', 120).primary();
      t.text('setting_value').notNullable();
      t.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('plans'))) {
    await knex.schema.createTable('plans', (t) => {
      t.increments('id').primary();
      t.string('slug', 80).notNullable().unique();
      t.string('name', 120).notNullable();
      t.string('cadence', 80).notNullable();
      t.string('price_label', 120).notNullable();
      t.decimal('base_price', 10, 2).notNullable().defaultTo(0);
      t.text('description').notNullable();
      t.text('features_json').notNullable();
      t.boolean('is_active').notNullable().defaultTo(true);
      t.integer('sort_order').notNullable().defaultTo(0);
      t.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('call_logs'))) {
    await knex.schema.createTable('call_logs', (t) => {
      t.increments('id').primary();
      t.integer('lead_id').unsigned().nullable().references('id').inTable('leads').onDelete('SET NULL');
      t.string('caller_name', 150).notNullable();
      t.string('caller_phone', 40).notNullable();
      t.string('zip', 10).nullable();
      t.string('direction', 32).notNullable().defaultTo('inbound');
      t.string('outcome', 80).notNullable();
      t.boolean('followup_needed').notNullable().defaultTo(false);
      t.boolean('followup_completed').notNullable().defaultTo(false);
      t.integer('duration_minutes').notNullable().defaultTo(0);
      t.text('notes').nullable();
      t.integer('logged_by_user_id').unsigned().nullable();
      t.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('consents'))) {
    await knex.schema.createTable('consents', (t) => {
      t.increments('id').primary();
      t.integer('lead_id').unsigned().notNullable().references('id').inTable('leads').onDelete('CASCADE');
      t.string('consent_type', 64).notNullable().defaultTo('tcpa_contact');
      t.text('consent_text').notNullable();
      t.boolean('consented').notNullable().defaultTo(true);
      t.string('ip_address', 64).nullable();
      t.string('user_agent', 255).nullable();
      t.timestamp('consented_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('uploads'))) {
    await knex.schema.createTable('uploads', (t) => {
      t.increments('id').primary();
      t.integer('lead_id').unsigned().notNullable().references('id').inTable('leads').onDelete('CASCADE');
      t.string('storage_provider', 32).notNullable();
      t.string('object_key', 255).notNullable();
      t.string('original_name', 255).notNullable();
      t.string('mime_type', 64).notNullable();
      t.integer('byte_size').notNullable();
      t.boolean('exif_stripped').notNullable().defaultTo(true);
      t.binary('preview_blob').nullable();
      t.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('leadsmart_sync_logs'))) {
    await knex.schema.createTable('leadsmart_sync_logs', (t) => {
      t.increments('id').primary();
      t.integer('lead_id').unsigned().notNullable().references('id').inTable('leads').onDelete('CASCADE');
      t.integer('attempt_number').notNullable().defaultTo(1);
      t.string('status', 32).notNullable();
      t.integer('http_status').nullable();
      t.text('request_payload').nullable();
      t.text('response_body').nullable();
      t.text('error_message').nullable();
      t.timestamp('created_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('jobs'))) {
    await knex.schema.createTable('jobs', (t) => {
      t.increments('id').primary();
      t.string('job_type', 64).notNullable();
      t.text('payload_json').notNullable();
      t.string('status', 32).notNullable().defaultTo('pending');
      t.integer('attempts').notNullable().defaultTo(0);
      t.integer('max_attempts').notNullable().defaultTo(4);
      t.datetime('next_run_at').notNullable();
      t.text('last_error').nullable();
      t.datetime('completed_at').nullable();
      t.timestamps(true, true);
      t.index(['status', 'next_run_at'], 'idx_jobs_status_run');
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const order = [
    'jobs',
    'leadsmart_sync_logs',
    'uploads',
    'consents',
    'call_logs',
    'plans',
    'settings',
    'pricing',
    'reviews',
    'bookings',
    'leads',
    'services',
    'customers',
    'users',
  ];
  for (const tbl of order) {
    await knex.schema.dropTableIfExists(tbl);
  }
}
