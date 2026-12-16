
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "affiliate_commissions": {
                  Row: {
                    "affiliate_id": string,"amount_cents": number,"applied_at": string | null,"available_at": string | null,"commission_cents": number,"created_at": string,"currency": string,"id": string,"paid_at": string | null,"paid_on": string,"payout_id": string | null,"referral_id": string,"status": string,"stripe_charge_id": string | null,"stripe_invoice_id": string,"stripe_payment_intent_id": string | null,"updated_at": string,"void_reason": string | null
                  }
                  Insert: {
                    "affiliate_id": string,"amount_cents": number,"applied_at"?: string | null,"available_at"?: string | null,"commission_cents": number,"created_at"?: string,"currency"?: string,"id"?: string,"paid_at"?: string | null,"paid_on"?: string,"payout_id"?: string | null,"referral_id": string,"status"?: string,"stripe_charge_id"?: string | null,"stripe_invoice_id": string,"stripe_payment_intent_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Update: {
                    "affiliate_id"?: string,"amount_cents"?: number,"applied_at"?: string | null,"available_at"?: string | null,"commission_cents"?: number,"created_at"?: string,"currency"?: string,"id"?: string,"paid_at"?: string | null,"paid_on"?: string,"payout_id"?: string | null,"referral_id"?: string,"status"?: string,"stripe_charge_id"?: string | null,"stripe_invoice_id"?: string,"stripe_payment_intent_id"?: string | null,"updated_at"?: string,"void_reason"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
      columns: ["affiliate_id"]
isOneToOne: false
      referencedRelation: "affiliates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "affiliate_commissions_payout_fk"
      columns: ["payout_id"]
isOneToOne: false
      referencedRelation: "affiliate_payouts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "affiliate_commissions_referral_id_fkey"
      columns: ["referral_id"]
isOneToOne: false
      referencedRelation: "referrals"
      referencedColumns: ["id"]
    }
                  ]
                },"affiliate_payouts": {
                  Row: {
                    "affiliate_id": string,"amount_cents": number,"attempts": number,"created_at": string,"currency": string,"done_at": string | null,"error": string | null,"id": string,"method": string,"status": string,"stripe_id": string | null,"updated_at": string
                  }
                  Insert: {
                    "affiliate_id": string,"amount_cents": number,"attempts"?: number,"created_at"?: string,"currency"?: string,"done_at"?: string | null,"error"?: string | null,"id"?: string,"method": string,"status"?: string,"stripe_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "affiliate_id"?: string,"amount_cents"?: number,"attempts"?: number,"created_at"?: string,"currency"?: string,"done_at"?: string | null,"error"?: string | null,"id"?: string,"method"?: string,"status"?: string,"stripe_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "affiliate_payouts_affiliate_id_fkey"
      columns: ["affiliate_id"]
isOneToOne: false
      referencedRelation: "affiliates"
      referencedColumns: ["id"]
    }
                  ]
                },"affiliates": {
                  Row: {
                    "code": string,"connect_account_id": string | null,"connect_ready": boolean,"created_at": string,"id": string,"payout_method": string,"payout_note": string | null,"percent_bp": number,"status": string,"updated_at": string,"user_id": string
                  }
                  Insert: {
                    "code": string,"connect_account_id"?: string | null,"connect_ready"?: boolean,"created_at"?: string,"id"?: string,"payout_method"?: string,"payout_note"?: string | null,"percent_bp"?: number,"status"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "code"?: string,"connect_account_id"?: string | null,"connect_ready"?: boolean,"created_at"?: string,"id"?: string,"payout_method"?: string,"payout_note"?: string | null,"percent_bp"?: number,"status"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_home_notes": {
                  Row: {
                    "content": string,"created_at": string,"day": string,"id": string,"kind": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "content": string,"created_at"?: string,"day": string,"id"?: string,"kind": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"day"?: string,"id"?: string,"kind"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_home_notes_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_prices": {
                  Row: {
                    "created_at": string,"id": string,"input_eur_per_mtok": number,"model": string,"output_eur_per_mtok": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"input_eur_per_mtok": number,"model": string,"output_eur_per_mtok": number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"input_eur_per_mtok"?: number,"model"?: string,"output_eur_per_mtok"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_prices_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "cost_micros": number,"created_at": string,"error": string | null,"feature": string,"id": string,"input_tokens": number,"model": string,"ok": boolean,"output_tokens": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "cost_micros"?: number,"created_at"?: string,"error"?: string | null,"feature": string,"id"?: string,"input_tokens"?: number,"model": string,"ok"?: boolean,"output_tokens"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "cost_micros"?: number,"created_at"?: string,"error"?: string | null,"feature"?: string,"id"?: string,"input_tokens"?: number,"model"?: string,"ok"?: boolean,"output_tokens"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"api_tokens": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"kind": string,"token_hash": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"kind": string,"token_hash": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"token_hash"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "api_tokens_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "api_tokens_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"billing_counters": {
                  Row: {
                    "cap": number,"key": string,"used": number
                  }
                  Insert: {
                    "cap": number,"key": string,"used"?: number
                  }
                  Update: {
                    "cap"?: number,"key"?: string,"used"?: number
                  }
                  Relationships: [
                    
                  ]
                },"billing_fingerprints": {
                  Row: {
                    "created_at": string,"fingerprint": string,"user_id": string
                  }
                  Insert: {
                    "created_at"?: string,"fingerprint": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"fingerprint"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"billing_settings": {
                  Row: {
                    "id": boolean,"launch_at": string | null,"live": boolean,"mode": string,"owner_ids": (string)[],"owner_list": boolean,"updated_at": string
                  }
                  Insert: {
                    "id"?: boolean,"launch_at"?: string | null,"live"?: boolean,"mode"?: string,"owner_ids"?: (string)[],"owner_list"?: boolean,"updated_at"?: string
                  }
                  Update: {
                    "id"?: boolean,"launch_at"?: string | null,"live"?: boolean,"mode"?: string,"owner_ids"?: (string)[],"owner_list"?: boolean,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"billing_state": {
                  Row: {
                    "celebrated_at": string | null,"created_at": string,"first_win_at": string | null,"paid_trial_used_at": string | null,"stripe_customer_id": string | null,"trial_ends_at": string | null,"trial_reason": string | null,"trial_started_at": string | null,"updated_at": string,"user_id": string
                  }
                  Insert: {
                    "celebrated_at"?: string | null,"created_at"?: string,"first_win_at"?: string | null,"paid_trial_used_at"?: string | null,"stripe_customer_id"?: string | null,"trial_ends_at"?: string | null,"trial_reason"?: string | null,"trial_started_at"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "celebrated_at"?: string | null,"created_at"?: string,"first_win_at"?: string | null,"paid_trial_used_at"?: string | null,"stripe_customer_id"?: string | null,"trial_ends_at"?: string | null,"trial_reason"?: string | null,"trial_started_at"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bio_clicks": {
                  Row: {
                    "clicks": number,"day": string,"link_id": string,"user_id": string
                  }
                  Insert: {
                    "clicks"?: number,"day": string,"link_id": string,"user_id": string
                  }
                  Update: {
                    "clicks"?: number,"day"?: string,"link_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bio_clicks_link_id_fkey"
      columns: ["link_id"]
isOneToOne: false
      referencedRelation: "bio_links"
      referencedColumns: ["id"]
    }
                  ]
                },"bio_inquiries": {
                  Row: {
                    "budget": string | null,"company": string | null,"created_at": string,"deal_ref": string | null,"email": string,"id": string,"message": string,"name": string,"page_id": string,"status": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "budget"?: string | null,"company"?: string | null,"created_at"?: string,"deal_ref"?: string | null,"email": string,"id"?: string,"message": string,"name": string,"page_id": string,"status"?: string,"updated_at"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "budget"?: string | null,"company"?: string | null,"created_at"?: string,"deal_ref"?: string | null,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"page_id"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bio_inquiries_page_id_workspace_id_fkey"
      columns: ["page_id","workspace_id"]
isOneToOne: false
      referencedRelation: "bio_pages"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "bio_inquiries_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"bio_links": {
                  Row: {
                    "created_at": string,"enabled": boolean,"id": string,"image_url": string | null,"kind": string,"label": string,"page_id": string,"position": number,"price_cents": number | null,"updated_at": string,"url": string | null,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"enabled"?: boolean,"id"?: string,"image_url"?: string | null,"kind": string,"label": string,"page_id": string,"position"?: number,"price_cents"?: number | null,"updated_at"?: string,"url"?: string | null,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"enabled"?: boolean,"id"?: string,"image_url"?: string | null,"kind"?: string,"label"?: string,"page_id"?: string,"position"?: number,"price_cents"?: number | null,"updated_at"?: string,"url"?: string | null,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bio_links_page_id_workspace_id_fkey"
      columns: ["page_id","workspace_id"]
isOneToOne: false
      referencedRelation: "bio_pages"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "bio_links_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"bio_pages": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"created_at": string,"display_name": string,"id": string,"kit_account_ids": (string)[] | null,"published": boolean,"show_contact": boolean,"show_media_kit": boolean,"slug": string,"theme": string,"updated_at": string,"user_id": string,"whatsapp": string | null,"workspace_id": string
                  }
                  Insert: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name": string,"id"?: string,"kit_account_ids"?: (string)[] | null,"published"?: boolean,"show_contact"?: boolean,"show_media_kit"?: boolean,"slug": string,"theme"?: string,"updated_at"?: string,"user_id"?: string,"whatsapp"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"kit_account_ids"?: (string)[] | null,"published"?: boolean,"show_contact"?: boolean,"show_media_kit"?: boolean,"slug"?: string,"theme"?: string,"updated_at"?: string,"user_id"?: string,"whatsapp"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bio_pages_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_deal_deliverables": {
                  Row: {
                    "created_at": string,"deal_id": string,"due_on": string | null,"id": string,"kind": string,"post_id": string | null,"status": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"deal_id": string,"due_on"?: string | null,"id"?: string,"kind": string,"post_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"deal_id"?: string,"due_on"?: string | null,"id"?: string,"kind"?: string,"post_id"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_deal_deliverables_deal_id_workspace_id_fkey"
      columns: ["deal_id","workspace_id"]
isOneToOne: false
      referencedRelation: "brand_deals"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "brand_deal_deliverables_post_id_workspace_id_fkey"
      columns: ["post_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "brand_deal_deliverables_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_deal_payments": {
                  Row: {
                    "amount_cents": number,"created_at": string,"deal_id": string,"id": string,"method": string,"note": string | null,"paid_on": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"deal_id": string,"id"?: string,"method"?: string,"note"?: string | null,"paid_on": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"deal_id"?: string,"id"?: string,"method"?: string,"note"?: string | null,"paid_on"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_deal_payments_deal_id_workspace_id_fkey"
      columns: ["deal_id","workspace_id"]
isOneToOne: false
      referencedRelation: "brand_deals"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "brand_deal_payments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_deals": {
                  Row: {
                    "amount_cents": number,"brand": string,"business_id": string | null,"contact_email": string | null,"contact_instagram": string | null,"contact_name": string | null,"contact_phone": string | null,"created_at": string,"currency": string,"due_cents": number | null,"expected_pay_date": string | null,"id": string,"last_reminder_at": string | null,"networks": (string)[],"notes": string | null,"paid_cents": number,"status": string,"status_changed_at": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "amount_cents"?: number,"brand": string,"business_id"?: string | null,"contact_email"?: string | null,"contact_instagram"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency"?: string,"due_cents"?: never,"expected_pay_date"?: string | null,"id"?: string,"last_reminder_at"?: string | null,"networks"?: (string)[],"notes"?: string | null,"paid_cents"?: number,"status"?: string,"status_changed_at"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"brand"?: string,"business_id"?: string | null,"contact_email"?: string | null,"contact_instagram"?: string | null,"contact_name"?: string | null,"contact_phone"?: string | null,"created_at"?: string,"currency"?: string,"due_cents"?: never,"expected_pay_date"?: string | null,"id"?: string,"last_reminder_at"?: string | null,"networks"?: (string)[],"notes"?: string | null,"paid_cents"?: number,"status"?: string,"status_changed_at"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_deals_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "brand_deals_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_offer_application_links": {
                  Row: {
                    "application_id": string,"bio": string | null,"created_at": string,"kit": string | null,"user_id": string
                  }
                  Insert: {
                    "application_id": string,"bio"?: string | null,"created_at"?: string,"kit"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "application_id"?: string,"bio"?: string | null,"created_at"?: string,"kit"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_offer_application_links_application_id_fkey"
      columns: ["application_id"]
isOneToOne: true
      referencedRelation: "brand_offer_applications"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_offer_applications": {
                  Row: {
                    "created_at": string,"deal_ref": string | null,"decided_at": string | null,"fee_cents": number | null,"fee_paid_at": string | null,"fee_paid_cents": number | null,"fee_payment_intent": string | null,"fee_session_id": string | null,"fee_status": string | null,"id": string,"message": string,"offer_id": string,"profile": NonNullable<Json>,"status": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"deal_ref"?: string | null,"decided_at"?: string | null,"fee_cents"?: number | null,"fee_paid_at"?: string | null,"fee_paid_cents"?: number | null,"fee_payment_intent"?: string | null,"fee_session_id"?: string | null,"fee_status"?: string | null,"id"?: string,"message": string,"offer_id": string,"profile"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"deal_ref"?: string | null,"decided_at"?: string | null,"fee_cents"?: number | null,"fee_paid_at"?: string | null,"fee_paid_cents"?: number | null,"fee_payment_intent"?: string | null,"fee_session_id"?: string | null,"fee_status"?: string | null,"id"?: string,"message"?: string,"offer_id"?: string,"profile"?: NonNullable<Json>,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_offer_applications_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "brand_offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "brand_offer_applications_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_offers": {
                  Row: {
                    "brand_id": string,"city": string | null,"country": string | null,"created_at": string,"deadline": string | null,"description": string,"id": string,"kind": string,"listing_fee_cents": number | null,"min_age": number,"min_followers": NonNullable<Json>,"networks": (string)[],"niches": (string)[],"pay_cents": number | null,"pay_type": string,"product_note": string | null,"slots": number,"status": string,"title": string,"updated_at": string,"user_id": string
                  }
                  Insert: {
                    "brand_id": string,"city"?: string | null,"country"?: string | null,"created_at"?: string,"deadline"?: string | null,"description": string,"id"?: string,"kind": string,"listing_fee_cents"?: number | null,"min_age"?: number,"min_followers"?: NonNullable<Json>,"networks": (string)[],"niches"?: (string)[],"pay_cents"?: number | null,"pay_type": string,"product_note"?: string | null,"slots"?: number,"status"?: string,"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "brand_id"?: string,"city"?: string | null,"country"?: string | null,"created_at"?: string,"deadline"?: string | null,"description"?: string,"id"?: string,"kind"?: string,"listing_fee_cents"?: number | null,"min_age"?: number,"min_followers"?: NonNullable<Json>,"networks"?: (string)[],"niches"?: (string)[],"pay_cents"?: number | null,"pay_type"?: string,"product_note"?: string | null,"slots"?: number,"status"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_offers_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_profiles": {
                  Row: {
                    "about": string | null,"city": string | null,"contact_email": string | null,"country": string | null,"created_at": string,"id": string,"instagram": string | null,"name": string,"review_note": string | null,"reviewed_at": string | null,"status": string,"updated_at": string,"user_id": string,"website": string | null,"workspace_id": string
                  }
                  Insert: {
                    "about"?: string | null,"city"?: string | null,"contact_email"?: string | null,"country"?: string | null,"created_at"?: string,"id"?: string,"instagram"?: string | null,"name": string,"review_note"?: string | null,"reviewed_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"website"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "about"?: string | null,"city"?: string | null,"contact_email"?: string | null,"country"?: string | null,"created_at"?: string,"id"?: string,"instagram"?: string | null,"name"?: string,"review_note"?: string | null,"reviewed_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"website"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_profiles_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"businesses": {
                  Row: {
                    "apparel_mode": string | null,"archived": boolean,"brand": Json | null,"color": string,"created_at": string,"description": string | null,"goal_hint": string | null,"icon": string,"id": string,"is_general": boolean,"kind": string | null,"modules": (string)[],"name": string,"onboarded_at": string | null,"payment_note": string | null,"production_enabled": boolean,"sort_order": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "apparel_mode"?: string | null,"archived"?: boolean,"brand"?: Json | null,"color"?: string,"created_at"?: string,"description"?: string | null,"goal_hint"?: string | null,"icon"?: string,"id"?: string,"is_general"?: boolean,"kind"?: string | null,"modules"?: (string)[],"name": string,"onboarded_at"?: string | null,"payment_note"?: string | null,"production_enabled"?: boolean,"sort_order"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "apparel_mode"?: string | null,"archived"?: boolean,"brand"?: Json | null,"color"?: string,"created_at"?: string,"description"?: string | null,"goal_hint"?: string | null,"icon"?: string,"id"?: string,"is_general"?: boolean,"kind"?: string | null,"modules"?: (string)[],"name"?: string,"onboarded_at"?: string | null,"payment_note"?: string | null,"production_enabled"?: boolean,"sort_order"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "businesses_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"channel_fees": {
                  Row: {
                    "business_id": string,"channel": string,"channel_key": string | null,"created_at": string,"fixed_cents": number,"id": string,"percent_bp": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"channel": string,"channel_key"?: never,"created_at"?: string,"fixed_cents"?: number,"id"?: string,"percent_bp"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"channel"?: string,"channel_key"?: never,"created_at"?: string,"fixed_cents"?: number,"id"?: string,"percent_bp"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "channel_fees_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "channel_fees_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"chat_messages": {
                  Row: {
                    "action_status": string | null,"content": string,"conversation_id": string,"created_at": string,"id": string,"links": Json | null,"pending_action": Json | null,"role": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "action_status"?: string | null,"content"?: string,"conversation_id": string,"created_at"?: string,"id"?: string,"links"?: Json | null,"pending_action"?: Json | null,"role": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "action_status"?: string | null,"content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"links"?: Json | null,"pending_action"?: Json | null,"role"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "chat_messages_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"content_ideas": {
                  Row: {
                    "body": string | null,"business_id": string | null,"created_at": string,"cta": string | null,"deal_id": string | null,"format": string | null,"hook": string | null,"id": string,"network": string | null,"notes": string | null,"post_id": string | null,"status": string,"tags": (string)[],"template_id": string | null,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "body"?: string | null,"business_id"?: string | null,"created_at"?: string,"cta"?: string | null,"deal_id"?: string | null,"format"?: string | null,"hook"?: string | null,"id"?: string,"network"?: string | null,"notes"?: string | null,"post_id"?: string | null,"status"?: string,"tags"?: (string)[],"template_id"?: string | null,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "body"?: string | null,"business_id"?: string | null,"created_at"?: string,"cta"?: string | null,"deal_id"?: string | null,"format"?: string | null,"hook"?: string | null,"id"?: string,"network"?: string | null,"notes"?: string | null,"post_id"?: string | null,"status"?: string,"tags"?: (string)[],"template_id"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_ideas_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "content_ideas_deal_id_workspace_id_fkey"
      columns: ["deal_id","workspace_id"]
isOneToOne: false
      referencedRelation: "brand_deals"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "content_ideas_post_id_workspace_id_fkey"
      columns: ["post_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "content_ideas_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"creator_profiles": {
                  Row: {
                    "about": string | null,"city": string | null,"country": string | null,"created_at": string,"declared": NonNullable<Json>,"id": string,"niches": (string)[],"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "about"?: string | null,"city"?: string | null,"country"?: string | null,"created_at"?: string,"declared"?: NonNullable<Json>,"id"?: string,"niches"?: (string)[],"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "about"?: string | null,"city"?: string | null,"country"?: string | null,"created_at"?: string,"declared"?: NonNullable<Json>,"id"?: string,"niches"?: (string)[],"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "creator_profiles_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"design_dtf_rules": {
                  Row: {
                    "business_id": string,"created_at": string,"design": string,"dtf_color": string,"id": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"design": string,"dtf_color": string,"id"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"design"?: string,"dtf_color"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "design_dtf_rules_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "design_dtf_rules_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"dtf_designs": {
                  Row: {
                    "business_id": string,"created_at": string,"garment_model": string | null,"id": string,"kind": string,"name": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"garment_model"?: string | null,"id"?: string,"kind"?: string,"name": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"garment_model"?: string | null,"id"?: string,"kind"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dtf_designs_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "dtf_designs_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"dtf_stocks": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"min_quantity": number,"name": string,"quantity": number,"unit_cost_cents": number | null,"updated_at": string,"user_id": string,"variant": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"min_quantity"?: number,"name": string,"quantity"?: number,"unit_cost_cents"?: number | null,"updated_at"?: string,"user_id"?: string,"variant": string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"min_quantity"?: number,"name"?: string,"quantity"?: number,"unit_cost_cents"?: number | null,"updated_at"?: string,"user_id"?: string,"variant"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dtf_stocks_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "dtf_stocks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"email_campaigns": {
                  Row: {
                    "enqueued_at": string,"key": string,"total": number
                  }
                  Insert: {
                    "enqueued_at"?: string,"key": string,"total"?: number
                  }
                  Update: {
                    "enqueued_at"?: string,"key"?: string,"total"?: number
                  }
                  Relationships: [
                    
                  ]
                },"email_log": {
                  Row: {
                    "attempts": number,"category": string,"created_at": string,"dedupe_key": string,"error": string | null,"id": string,"kind": string,"locked_until": string | null,"params": NonNullable<Json>,"priority": number,"provider": string | null,"provider_id": string | null,"send_after": string,"sent_at": string | null,"status": string,"template": string,"to_email": string,"updated_at": string,"user_id": string | null
                  }
                  Insert: {
                    "attempts"?: number,"category": string,"created_at"?: string,"dedupe_key": string,"error"?: string | null,"id"?: string,"kind": string,"locked_until"?: string | null,"params"?: NonNullable<Json>,"priority"?: number,"provider"?: string | null,"provider_id"?: string | null,"send_after"?: string,"sent_at"?: string | null,"status"?: string,"template": string,"to_email": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "attempts"?: number,"category"?: string,"created_at"?: string,"dedupe_key"?: string,"error"?: string | null,"id"?: string,"kind"?: string,"locked_until"?: string | null,"params"?: NonNullable<Json>,"priority"?: number,"provider"?: string | null,"provider_id"?: string | null,"send_after"?: string,"sent_at"?: string | null,"status"?: string,"template"?: string,"to_email"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"email_suppressions": {
                  Row: {
                    "created_at": string,"email": string,"reason": string
                  }
                  Insert: {
                    "created_at"?: string,"email": string,"reason"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"reason"?: string
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "all_day": boolean,"business_id": string | null,"created_at": string,"end_date": string,"end_time": string | null,"id": string,"location": string | null,"notes": string | null,"recurrence": Json | null,"start_date": string,"start_time": string | null,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "all_day"?: boolean,"business_id"?: string | null,"created_at"?: string,"end_date": string,"end_time"?: string | null,"id"?: string,"location"?: string | null,"notes"?: string | null,"recurrence"?: Json | null,"start_date": string,"start_time"?: string | null,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "all_day"?: boolean,"business_id"?: string | null,"created_at"?: string,"end_date"?: string,"end_time"?: string | null,"id"?: string,"location"?: string | null,"notes"?: string | null,"recurrence"?: Json | null,"start_date"?: string,"start_time"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "events_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_categories": {
                  Row: {
                    "color": string,"created_at": string,"id": string,"name": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_categories_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"expense_splits": {
                  Row: {
                    "business_id": string,"created_at": string,"expense_id": string,"id": string,"percent_bp": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"expense_id": string,"id"?: string,"percent_bp": number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"expense_id"?: string,"id"?: string,"percent_bp"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expense_splits_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "expense_splits_expense_id_workspace_id_fkey"
      columns: ["expense_id","workspace_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "expense_splits_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount_cents": number,"attachment_path": string | null,"business_id": string,"category_id": string | null,"concept": string | null,"created_at": string,"expense_date": string,"external_id": string | null,"fts": unknown,"id": string,"payment_method": string | null,"recurrence": string | null,"recurrence_end": string | null,"recurring_parent_id": string | null,"supplier": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "amount_cents": number,"attachment_path"?: string | null,"business_id": string,"category_id"?: string | null,"concept"?: string | null,"created_at"?: string,"expense_date"?: string,"external_id"?: string | null,"fts"?: never,"id"?: string,"payment_method"?: string | null,"recurrence"?: string | null,"recurrence_end"?: string | null,"recurring_parent_id"?: string | null,"supplier"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"attachment_path"?: string | null,"business_id"?: string,"category_id"?: string | null,"concept"?: string | null,"created_at"?: string,"expense_date"?: string,"external_id"?: string | null,"fts"?: never,"id"?: string,"payment_method"?: string | null,"recurrence"?: string | null,"recurrence_end"?: string | null,"recurring_parent_id"?: string | null,"supplier"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "expenses_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "expense_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_recurring_parent_id_fkey"
      columns: ["recurring_parent_id"]
isOneToOne: false
      referencedRelation: "expenses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "expenses_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"folders": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"parent_id": string | null,"sort_order": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"parent_id"?: string | null,"sort_order"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"parent_id"?: string | null,"sort_order"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "folders_parent_id_workspace_id_fkey"
      columns: ["parent_id","workspace_id"]
isOneToOne: false
      referencedRelation: "folders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "folders_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"founder_claims": {
                  Row: {
                    "claimed_at": string,"released_at": string | null,"stripe_subscription_id": string | null,"user_id": string
                  }
                  Insert: {
                    "claimed_at"?: string,"released_at"?: string | null,"stripe_subscription_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "claimed_at"?: string,"released_at"?: string | null,"stripe_subscription_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"funnel_events": {
                  Row: {
                    "anon_id": string,"campaign": string | null,"created_at": string,"event": string,"id": number,"medium": string | null,"path": string | null,"source": string
                  }
                  Insert: {
                    "anon_id": string,"campaign"?: string | null,"created_at"?: string,"event": string,"id"?: never,"medium"?: string | null,"path"?: string | null,"source"?: string
                  }
                  Update: {
                    "anon_id"?: string,"campaign"?: string | null,"created_at"?: string,"event"?: string,"id"?: never,"medium"?: string | null,"path"?: string | null,"source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"goal_milestones": {
                  Row: {
                    "created_at": string,"done": boolean,"goal_id": string,"id": string,"sort_order": number,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"done"?: boolean,"goal_id": string,"id"?: string,"sort_order"?: number,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"done"?: boolean,"goal_id"?: string,"id"?: string,"sort_order"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_milestones_goal_id_workspace_id_fkey"
      columns: ["goal_id","workspace_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "goal_milestones_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"goal_progress": {
                  Row: {
                    "created_at": string,"goal_id": string,"id": string,"note": string | null,"recorded_on": string,"updated_at": string,"user_id": string,"value": number,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"goal_id": string,"id"?: string,"note"?: string | null,"recorded_on"?: string,"updated_at"?: string,"user_id"?: string,"value": number,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"goal_id"?: string,"id"?: string,"note"?: string | null,"recorded_on"?: string,"updated_at"?: string,"user_id"?: string,"value"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_progress_goal_id_workspace_id_fkey"
      columns: ["goal_id","workspace_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "goal_progress_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"goals": {
                  Row: {
                    "auto_source": string | null,"business_id": string | null,"completed_at": string | null,"created_at": string,"current_value": number,"deadline": string | null,"description": string | null,"id": string,"measure_type": string,"period_start": string | null,"status": string,"target_value": number,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "auto_source"?: string | null,"business_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"current_value"?: number,"deadline"?: string | null,"description"?: string | null,"id"?: string,"measure_type"?: string,"period_start"?: string | null,"status"?: string,"target_value"?: number,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "auto_source"?: string | null,"business_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"current_value"?: number,"deadline"?: string | null,"description"?: string | null,"id"?: string,"measure_type"?: string,"period_start"?: string | null,"status"?: string,"target_value"?: number,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goals_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "goals_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"house_ads": {
                  Row: {
                    "active": boolean,"body": string | null,"created_at": string,"created_by": string | null,"cta": string | null,"ends_at": string | null,"id": string,"image_url": string | null,"link_url": string,"placements": (string)[],"starts_at": string | null,"title": string,"updated_at": string,"weight": number
                  }
                  Insert: {
                    "active"?: boolean,"body"?: string | null,"created_at"?: string,"created_by"?: string | null,"cta"?: string | null,"ends_at"?: string | null,"id"?: string,"image_url"?: string | null,"link_url": string,"placements"?: (string)[],"starts_at"?: string | null,"title": string,"updated_at"?: string,"weight"?: number
                  }
                  Update: {
                    "active"?: boolean,"body"?: string | null,"created_at"?: string,"created_by"?: string | null,"cta"?: string | null,"ends_at"?: string | null,"id"?: string,"image_url"?: string | null,"link_url"?: string,"placements"?: (string)[],"starts_at"?: string | null,"title"?: string,"updated_at"?: string,"weight"?: number
                  }
                  Relationships: [
                    
                  ]
                },"inbox_items": {
                  Row: {
                    "ai_attempts": number,"ai_last_error": string | null,"ai_next_try_at": string | null,"captured_at": string,"client_id": string,"created_at": string,"id": string,"processed_at": string | null,"proposal": Json | null,"raw_text": string,"source": string,"status": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "ai_attempts"?: number,"ai_last_error"?: string | null,"ai_next_try_at"?: string | null,"captured_at"?: string,"client_id": string,"created_at"?: string,"id"?: string,"processed_at"?: string | null,"proposal"?: Json | null,"raw_text": string,"source"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "ai_attempts"?: number,"ai_last_error"?: string | null,"ai_next_try_at"?: string | null,"captured_at"?: string,"client_id"?: string,"created_at"?: string,"id"?: string,"processed_at"?: string | null,"proposal"?: Json | null,"raw_text"?: string,"source"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inbox_items_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"incomes": {
                  Row: {
                    "amount_cents": number,"business_id": string,"concept": string | null,"created_at": string,"external_id": string | null,"id": string,"income_date": string,"method": string | null,"source": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "amount_cents": number,"business_id": string,"concept"?: string | null,"created_at"?: string,"external_id"?: string | null,"id"?: string,"income_date"?: string,"method"?: string | null,"source": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"business_id"?: string,"concept"?: string | null,"created_at"?: string,"external_id"?: string | null,"id"?: string,"income_date"?: string,"method"?: string | null,"source"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "incomes_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "incomes_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"integrations": {
                  Row: {
                    "account_email": string | null,"created_at": string,"id": string,"last_sync_added": number,"last_sync_at": string | null,"last_sync_error": string | null,"provider": string,"refresh_token_enc": string,"scopes": string | null,"sync_likes": boolean,"sync_playlists": NonNullable<Json>,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "account_email"?: string | null,"created_at"?: string,"id"?: string,"last_sync_added"?: number,"last_sync_at"?: string | null,"last_sync_error"?: string | null,"provider": string,"refresh_token_enc": string,"scopes"?: string | null,"sync_likes"?: boolean,"sync_playlists"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "account_email"?: string | null,"created_at"?: string,"id"?: string,"last_sync_added"?: number,"last_sync_at"?: string | null,"last_sync_error"?: string | null,"provider"?: string,"refresh_token_enc"?: string,"scopes"?: string | null,"sync_likes"?: boolean,"sync_playlists"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "integrations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "business_id": string,"created_at": string,"external_id": string | null,"id": string,"name": string,"updated_at": string,"url": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"external_id"?: string | null,"id"?: string,"name": string,"updated_at"?: string,"url": string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"external_id"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string,"url"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "invoices_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"leads": {
                  Row: {
                    "center_name": string,"city": string | null,"contact_name": string,"created_at": string,"email": string,"id": string,"kind": string,"message": string | null,"phone": string | null,"role": string | null,"source": string | null,"students": number | null
                  }
                  Insert: {
                    "center_name": string,"city"?: string | null,"contact_name": string,"created_at"?: string,"email": string,"id"?: string,"kind"?: string,"message"?: string | null,"phone"?: string | null,"role"?: string | null,"source"?: string | null,"students"?: number | null
                  }
                  Update: {
                    "center_name"?: string,"city"?: string | null,"contact_name"?: string,"created_at"?: string,"email"?: string,"id"?: string,"kind"?: string,"message"?: string | null,"phone"?: string | null,"role"?: string | null,"source"?: string | null,"students"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"learn_progress": {
                  Row: {
                    "course_id": string | null,"created_at": string,"days": NonNullable<Json>,"hearts": number,"hearts_at": string | null,"id": string,"lessons": NonNullable<Json>,"review": NonNullable<Json>,"updated_at": string,"user_id": string,"workspace_id": string,"xp": number
                  }
                  Insert: {
                    "course_id"?: string | null,"created_at"?: string,"days"?: NonNullable<Json>,"hearts"?: number,"hearts_at"?: string | null,"id"?: string,"lessons"?: NonNullable<Json>,"review"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"workspace_id": string,"xp"?: number
                  }
                  Update: {
                    "course_id"?: string | null,"created_at"?: string,"days"?: NonNullable<Json>,"hearts"?: number,"hearts_at"?: string | null,"id"?: string,"lessons"?: NonNullable<Json>,"review"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string,"xp"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "learn_progress_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"mail_accounts": {
                  Row: {
                    "business_id": string | null,"created_at": string,"delta_link": string | null,"display_name": string | null,"email": string,"id": string,"last_error": string | null,"last_sync_at": string | null,"notify_new": boolean,"provider": string,"refresh_token_enc": string,"status": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id"?: string | null,"created_at"?: string,"delta_link"?: string | null,"display_name"?: string | null,"email": string,"id"?: string,"last_error"?: string | null,"last_sync_at"?: string | null,"notify_new"?: boolean,"provider"?: string,"refresh_token_enc": string,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string | null,"created_at"?: string,"delta_link"?: string | null,"display_name"?: string | null,"email"?: string,"id"?: string,"last_error"?: string | null,"last_sync_at"?: string | null,"notify_new"?: boolean,"provider"?: string,"refresh_token_enc"?: string,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mail_accounts_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "mail_accounts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"mail_messages": {
                  Row: {
                    "account_id": string,"created_at": string,"from_address": string | null,"from_name": string | null,"fts": unknown,"graph_id": string,"has_attachments": boolean,"id": string,"is_read": boolean,"notified_at": string | null,"preview": string | null,"received_at": string,"subject": string | null,"triage": string | null,"updated_at": string,"user_id": string,"web_link": string | null,"workspace_id": string
                  }
                  Insert: {
                    "account_id": string,"created_at"?: string,"from_address"?: string | null,"from_name"?: string | null,"fts"?: never,"graph_id": string,"has_attachments"?: boolean,"id"?: string,"is_read"?: boolean,"notified_at"?: string | null,"preview"?: string | null,"received_at": string,"subject"?: string | null,"triage"?: string | null,"updated_at"?: string,"user_id": string,"web_link"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"from_address"?: string | null,"from_name"?: string | null,"fts"?: never,"graph_id"?: string,"has_attachments"?: boolean,"id"?: string,"is_read"?: boolean,"notified_at"?: string | null,"preview"?: string | null,"received_at"?: string,"subject"?: string | null,"triage"?: string | null,"updated_at"?: string,"user_id"?: string,"web_link"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mail_messages_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "mail_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mail_messages_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"mcp_tokens": {
                  Row: {
                    "created_at": string,"id": string,"last_client": string | null,"last_used_at": string | null,"token_hash": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_client"?: string | null,"last_used_at"?: string | null,"token_hash": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_client"?: string | null,"last_used_at"?: string | null,"token_hash"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mcp_tokens_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"news_digests": {
                  Row: {
                    "content": NonNullable<Json>,"cost_micros": number,"created_at": string,"day": string,"id": string,"manual_runs": number,"notified_at": string | null,"status": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "content": NonNullable<Json>,"cost_micros"?: number,"created_at"?: string,"day": string,"id"?: string,"manual_runs"?: number,"notified_at"?: string | null,"status": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "content"?: NonNullable<Json>,"cost_micros"?: number,"created_at"?: string,"day"?: string,"id"?: string,"manual_runs"?: number,"notified_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_digests_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"news_items": {
                  Row: {
                    "author": string | null,"created_at": string,"digest_day": string | null,"feedback": string | null,"fetched_at": string,"fts": unknown,"id": string,"image_url": string | null,"outlet": string | null,"published_at": string | null,"score": number | null,"snippet": string | null,"source_id": string | null,"source_kind": string,"title": string,"title_key": string,"topic_id": string | null,"updated_at": string,"url": string,"url_hash": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "author"?: string | null,"created_at"?: string,"digest_day"?: string | null,"feedback"?: string | null,"fetched_at"?: string,"fts"?: never,"id"?: string,"image_url"?: string | null,"outlet"?: string | null,"published_at"?: string | null,"score"?: number | null,"snippet"?: string | null,"source_id"?: string | null,"source_kind": string,"title": string,"title_key": string,"topic_id"?: string | null,"updated_at"?: string,"url": string,"url_hash": string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "author"?: string | null,"created_at"?: string,"digest_day"?: string | null,"feedback"?: string | null,"fetched_at"?: string,"fts"?: never,"id"?: string,"image_url"?: string | null,"outlet"?: string | null,"published_at"?: string | null,"score"?: number | null,"snippet"?: string | null,"source_id"?: string | null,"source_kind"?: string,"title"?: string,"title_key"?: string,"topic_id"?: string | null,"updated_at"?: string,"url"?: string,"url_hash"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_items_source_id_workspace_id_fkey"
      columns: ["source_id","workspace_id"]
isOneToOne: false
      referencedRelation: "news_sources"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "news_items_topic_id_workspace_id_fkey"
      columns: ["topic_id","workspace_id"]
isOneToOne: false
      referencedRelation: "news_topics"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "news_items_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"news_sources": {
                  Row: {
                    "active": boolean,"created_at": string,"fail_count": number,"handle": string | null,"id": string,"kind": string,"lang": string,"last_checked_at": string | null,"last_error": string | null,"last_fetched_at": string | null,"name": string,"preset": boolean,"status": string,"topic_id": string | null,"updated_at": string,"url": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"fail_count"?: number,"handle"?: string | null,"id"?: string,"kind": string,"lang"?: string,"last_checked_at"?: string | null,"last_error"?: string | null,"last_fetched_at"?: string | null,"name": string,"preset"?: boolean,"status"?: string,"topic_id"?: string | null,"updated_at"?: string,"url": string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"fail_count"?: number,"handle"?: string | null,"id"?: string,"kind"?: string,"lang"?: string,"last_checked_at"?: string | null,"last_error"?: string | null,"last_fetched_at"?: string | null,"name"?: string,"preset"?: boolean,"status"?: string,"topic_id"?: string | null,"updated_at"?: string,"url"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_sources_topic_id_workspace_id_fkey"
      columns: ["topic_id","workspace_id"]
isOneToOne: false
      referencedRelation: "news_topics"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "news_sources_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"news_topics": {
                  Row: {
                    "active": boolean,"color": string,"created_at": string,"description": string | null,"icon": string,"id": string,"keywords": (string)[],"name": string,"sort_order": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "active"?: boolean,"color"?: string,"created_at"?: string,"description"?: string | null,"icon"?: string,"id"?: string,"keywords"?: (string)[],"name": string,"sort_order"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"color"?: string,"created_at"?: string,"description"?: string | null,"icon"?: string,"id"?: string,"keywords"?: (string)[],"name"?: string,"sort_order"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "news_topics_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"notes": {
                  Row: {
                    "body": string,"business_id": string | null,"category_id": string | null,"created_at": string,"folder_id": string | null,"fts": unknown,"id": string,"pinned": boolean,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "body"?: string,"business_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"folder_id"?: string | null,"fts"?: never,"id"?: string,"pinned"?: boolean,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "body"?: string,"business_id"?: string | null,"category_id"?: string | null,"created_at"?: string,"folder_id"?: string | null,"fts"?: never,"id"?: string,"pinned"?: boolean,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notes_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "notes_category_fk"
      columns: ["category_id","workspace_id"]
isOneToOne: false
      referencedRelation: "video_categories"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "notes_folder_id_workspace_id_fkey"
      columns: ["folder_id","workspace_id"]
isOneToOne: false
      referencedRelation: "folders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "notes_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_log": {
                  Row: {
                    "created_at": string,"dedupe_key": string,"id": string,"kind": string,"user_id": string
                  }
                  Insert: {
                    "created_at"?: string,"dedupe_key": string,"id"?: string,"kind": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string,"id"?: string,"kind"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"order_items": {
                  Row: {
                    "color": string | null,"created_at": string,"fts": unknown,"garment": string | null,"id": string,"order_id": string,"product_id": string | null,"product_name": string,"quantity": number,"size": string | null,"stock_effects": Json | null,"stock_key": string | null,"unit_cost_cents": number,"unit_price_cents": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "color"?: string | null,"created_at"?: string,"fts"?: never,"garment"?: string | null,"id"?: string,"order_id": string,"product_id"?: string | null,"product_name": string,"quantity"?: number,"size"?: string | null,"stock_effects"?: Json | null,"stock_key"?: string | null,"unit_cost_cents"?: number,"unit_price_cents"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "color"?: string | null,"created_at"?: string,"fts"?: never,"garment"?: string | null,"id"?: string,"order_id"?: string,"product_id"?: string | null,"product_name"?: string,"quantity"?: number,"size"?: string | null,"stock_effects"?: Json | null,"stock_key"?: string | null,"unit_cost_cents"?: number,"unit_price_cents"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_workspace_id_fkey"
      columns: ["order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"order_payments": {
                  Row: {
                    "amount_cents": number,"auto_web": boolean,"created_at": string,"id": string,"method": string,"note": string | null,"order_id": string,"paid_on": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "amount_cents": number,"auto_web"?: boolean,"created_at"?: string,"id"?: string,"method"?: string,"note"?: string | null,"order_id": string,"paid_on": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"auto_web"?: boolean,"created_at"?: string,"id"?: string,"method"?: string,"note"?: string | null,"order_id"?: string,"paid_on"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_payments_order_id_workspace_id_fkey"
      columns: ["order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "order_payments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "auto_paid_off": boolean,"business_id": string,"channel": string | null,"cost_cents": number,"created_at": string,"customer": string | null,"customer_email": string | null,"customer_instagram": string | null,"customer_phone": string | null,"due_cents": number | null,"external_id": string | null,"fee_cents": number,"fts": unknown,"id": string,"last_reminder_at": string | null,"notes": string | null,"order_date": string,"order_number": string | null,"paid_cents": number,"payment_reviewed": boolean,"source_post_id": string | null,"status": string,"total_cents": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "auto_paid_off"?: boolean,"business_id": string,"channel"?: string | null,"cost_cents"?: number,"created_at"?: string,"customer"?: string | null,"customer_email"?: string | null,"customer_instagram"?: string | null,"customer_phone"?: string | null,"due_cents"?: never,"external_id"?: string | null,"fee_cents"?: number,"fts"?: never,"id"?: string,"last_reminder_at"?: string | null,"notes"?: string | null,"order_date"?: string,"order_number"?: string | null,"paid_cents"?: number,"payment_reviewed"?: boolean,"source_post_id"?: string | null,"status"?: string,"total_cents"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "auto_paid_off"?: boolean,"business_id"?: string,"channel"?: string | null,"cost_cents"?: number,"created_at"?: string,"customer"?: string | null,"customer_email"?: string | null,"customer_instagram"?: string | null,"customer_phone"?: string | null,"due_cents"?: never,"external_id"?: string | null,"fee_cents"?: number,"fts"?: never,"id"?: string,"last_reminder_at"?: string | null,"notes"?: string | null,"order_date"?: string,"order_number"?: string | null,"paid_cents"?: number,"payment_reviewed"?: boolean,"source_post_id"?: string | null,"status"?: string,"total_cents"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "orders_source_post_fk"
      columns: ["source_post_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "orders_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"personal_finance": {
                  Row: {
                    "created_at": string,"id": string,"monthly_reminder": boolean,"opening_cents": number | null,"opening_on": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"monthly_reminder"?: boolean,"opening_cents"?: number | null,"opening_on"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"monthly_reminder"?: boolean,"opening_cents"?: number | null,"opening_on"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "personal_finance_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"personal_movements": {
                  Row: {
                    "amount_cents": number,"business_id": string | null,"created_at": string,"id": string,"kind": string,"moved_on": string,"note": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "amount_cents": number,"business_id"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"moved_on": string,"note"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"business_id"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"moved_on"?: string,"note"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "personal_movements_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "personal_movements_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"print_bag_checks": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"key": string,"quantity": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"key": string,"quantity": number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"key"?: string,"quantity"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "print_bag_checks_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "print_bag_checks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"business_id": string,"cost_cents": number,"created_at": string,"id": string,"name": string,"price_cents": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "active"?: boolean,"business_id": string,"cost_cents"?: number,"created_at"?: string,"id"?: string,"name": string,"price_cents"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"business_id"?: string,"cost_cents"?: number,"created_at"?: string,"id"?: string,"name"?: string,"price_cents"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "products_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "age_range": string | null,"ai_alert_month": string | null,"ai_auto_apply": boolean,"ai_monthly_budget_cents": number,"created_at": string,"daily_digest_enabled": boolean,"daily_digest_time": string,"default_workspace_id": string | null,"display_name": string | null,"event_lead_minutes": number,"heard_from": string | null,"heard_from_other": string | null,"id": string,"inbox_ai_suggest": boolean,"inbox_push_enabled": boolean,"mail_ai_allowed": boolean,"news_enabled": boolean,"news_time": string,"news_weekends": boolean,"onboarded_at": string | null,"onboarding": Json | null,"onboarding_step": string | null,"overdue_alert_enabled": boolean,"overdue_alert_time": string,"quiet_days": (number)[] | null,"quiet_hours_end": string,"quiet_hours_start": string,"review_daily_enabled": boolean,"review_daily_time": string,"review_monthly_enabled": boolean,"review_monthly_time": string,"review_weekly_dow": number,"review_weekly_enabled": boolean,"review_weekly_time": string,"social_alerts_enabled": boolean,"streak_alert_enabled": boolean,"streak_alert_time": string,"task_lead_minutes": number,"task_reminders_enabled": boolean,"timezone": string,"updated_at": string,"use_cases": (string)[],"user_id": string,"video_long_minutes": number,"weekly_review_dow": number,"weekly_review_enabled": boolean,"weekly_review_time": string
                  }
                  Insert: {
                    "age_range"?: string | null,"ai_alert_month"?: string | null,"ai_auto_apply"?: boolean,"ai_monthly_budget_cents"?: number,"created_at"?: string,"daily_digest_enabled"?: boolean,"daily_digest_time"?: string,"default_workspace_id"?: string | null,"display_name"?: string | null,"event_lead_minutes"?: number,"heard_from"?: string | null,"heard_from_other"?: string | null,"id"?: string,"inbox_ai_suggest"?: boolean,"inbox_push_enabled"?: boolean,"mail_ai_allowed"?: boolean,"news_enabled"?: boolean,"news_time"?: string,"news_weekends"?: boolean,"onboarded_at"?: string | null,"onboarding"?: Json | null,"onboarding_step"?: string | null,"overdue_alert_enabled"?: boolean,"overdue_alert_time"?: string,"quiet_days"?: (number)[] | null,"quiet_hours_end"?: string,"quiet_hours_start"?: string,"review_daily_enabled"?: boolean,"review_daily_time"?: string,"review_monthly_enabled"?: boolean,"review_monthly_time"?: string,"review_weekly_dow"?: number,"review_weekly_enabled"?: boolean,"review_weekly_time"?: string,"social_alerts_enabled"?: boolean,"streak_alert_enabled"?: boolean,"streak_alert_time"?: string,"task_lead_minutes"?: number,"task_reminders_enabled"?: boolean,"timezone"?: string,"updated_at"?: string,"use_cases"?: (string)[],"user_id": string,"video_long_minutes"?: number,"weekly_review_dow"?: number,"weekly_review_enabled"?: boolean,"weekly_review_time"?: string
                  }
                  Update: {
                    "age_range"?: string | null,"ai_alert_month"?: string | null,"ai_auto_apply"?: boolean,"ai_monthly_budget_cents"?: number,"created_at"?: string,"daily_digest_enabled"?: boolean,"daily_digest_time"?: string,"default_workspace_id"?: string | null,"display_name"?: string | null,"event_lead_minutes"?: number,"heard_from"?: string | null,"heard_from_other"?: string | null,"id"?: string,"inbox_ai_suggest"?: boolean,"inbox_push_enabled"?: boolean,"mail_ai_allowed"?: boolean,"news_enabled"?: boolean,"news_time"?: string,"news_weekends"?: boolean,"onboarded_at"?: string | null,"onboarding"?: Json | null,"onboarding_step"?: string | null,"overdue_alert_enabled"?: boolean,"overdue_alert_time"?: string,"quiet_days"?: (number)[] | null,"quiet_hours_end"?: string,"quiet_hours_start"?: string,"review_daily_enabled"?: boolean,"review_daily_time"?: string,"review_monthly_enabled"?: boolean,"review_monthly_time"?: string,"review_weekly_dow"?: number,"review_weekly_enabled"?: boolean,"review_weekly_time"?: string,"social_alerts_enabled"?: boolean,"streak_alert_enabled"?: boolean,"streak_alert_time"?: string,"task_lead_minutes"?: number,"task_reminders_enabled"?: boolean,"timezone"?: string,"updated_at"?: string,"use_cases"?: (string)[],"user_id"?: string,"video_long_minutes"?: number,"weekly_review_dow"?: number,"weekly_review_enabled"?: boolean,"weekly_review_time"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_default_workspace_id_fkey"
      columns: ["default_workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"last_success_at": string | null,"p256dh": string,"updated_at": string,"user_agent": string | null,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"last_success_at"?: string | null,"p256dh": string,"updated_at"?: string,"user_agent"?: string | null,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"last_success_at"?: string | null,"p256dh"?: string,"updated_at"?: string,"user_agent"?: string | null,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"referrals": {
                  Row: {
                    "affiliate_id": string,"code": string,"created_at": string,"id": string,"referred_user_id": string
                  }
                  Insert: {
                    "affiliate_id": string,"code": string,"created_at"?: string,"id"?: string,"referred_user_id": string
                  }
                  Update: {
                    "affiliate_id"?: string,"code"?: string,"created_at"?: string,"id"?: string,"referred_user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "referrals_affiliate_id_fkey"
      columns: ["affiliate_id"]
isOneToOne: false
      referencedRelation: "affiliates"
      referencedColumns: ["id"]
    }
                  ]
                },"reminders": {
                  Row: {
                    "created_at": string,"event_id": string | null,"id": string,"remind_at": string,"sent_at": string | null,"status": string,"task_id": string | null,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"event_id"?: string | null,"id"?: string,"remind_at": string,"sent_at"?: string | null,"status"?: string,"task_id"?: string | null,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"event_id"?: string | null,"id"?: string,"remind_at"?: string,"sent_at"?: string | null,"status"?: string,"task_id"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reminders_event_id_workspace_id_fkey"
      columns: ["event_id","workspace_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "reminders_task_id_workspace_id_fkey"
      columns: ["task_id","workspace_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "reminders_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"rest_periods": {
                  Row: {
                    "created_at": string,"end_time": string | null,"ends_on": string,"id": string,"note": string | null,"start_time": string | null,"starts_on": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"end_time"?: string | null,"ends_on": string,"id"?: string,"note"?: string | null,"start_time"?: string | null,"starts_on": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"end_time"?: string | null,"ends_on"?: string,"id"?: string,"note"?: string | null,"start_time"?: string | null,"starts_on"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rest_periods_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "ai_summary": string | null,"created_at": string,"data": NonNullable<Json>,"id": string,"kind": string,"notified_at": string | null,"period_end": string,"period_start": string,"priorities": (string)[],"reviewed_at": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "ai_summary"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"kind": string,"notified_at"?: string | null,"period_end": string,"period_start": string,"priorities"?: (string)[],"reviewed_at"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "ai_summary"?: string | null,"created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"kind"?: string,"notified_at"?: string | null,"period_end"?: string,"period_start"?: string,"priorities"?: (string)[],"reviewed_at"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ruta_progress": {
                  Row: {
                    "best_streak": number,"created_at": string,"id": string,"missions": NonNullable<Json>,"route_id": string,"started_on": string,"steps": NonNullable<Json>,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "best_streak"?: number,"created_at"?: string,"id"?: string,"missions"?: NonNullable<Json>,"route_id": string,"started_on"?: string,"steps"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "best_streak"?: number,"created_at"?: string,"id"?: string,"missions"?: NonNullable<Json>,"route_id"?: string,"started_on"?: string,"steps"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ruta_progress_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_videos": {
                  Row: {
                    "actions": NonNullable<Json>,"added_via": string,"analysis_attempts": number,"analysis_basis": string | null,"analysis_cost_micros": number,"analysis_error": string | null,"analysis_mode": string | null,"analysis_next_try_at": string | null,"analysis_status": string,"business_id": string | null,"business_reason": string | null,"category_id": string | null,"category_manual": boolean,"channel": string | null,"created_at": string,"duration_sec": number | null,"external_id": string | null,"fts": unknown,"id": string,"key_points": NonNullable<Json>,"notes": string | null,"origin_list": string | null,"published_at": string | null,"recategorized_at": string | null,"source": string,"status": string,"summary": string | null,"task_id": string | null,"thumbnail_url": string | null,"tiktok_fetch": string | null,"title": string,"unavailable": boolean,"updated_at": string,"upload_duration_sec": number | null,"upload_path": string | null,"url": string,"user_id": string,"utility": number | null,"workspace_id": string
                  }
                  Insert: {
                    "actions"?: NonNullable<Json>,"added_via"?: string,"analysis_attempts"?: number,"analysis_basis"?: string | null,"analysis_cost_micros"?: number,"analysis_error"?: string | null,"analysis_mode"?: string | null,"analysis_next_try_at"?: string | null,"analysis_status"?: string,"business_id"?: string | null,"business_reason"?: string | null,"category_id"?: string | null,"category_manual"?: boolean,"channel"?: string | null,"created_at"?: string,"duration_sec"?: number | null,"external_id"?: string | null,"fts"?: never,"id"?: string,"key_points"?: NonNullable<Json>,"notes"?: string | null,"origin_list"?: string | null,"published_at"?: string | null,"recategorized_at"?: string | null,"source": string,"status"?: string,"summary"?: string | null,"task_id"?: string | null,"thumbnail_url"?: string | null,"tiktok_fetch"?: string | null,"title"?: string,"unavailable"?: boolean,"updated_at"?: string,"upload_duration_sec"?: number | null,"upload_path"?: string | null,"url": string,"user_id"?: string,"utility"?: number | null,"workspace_id": string
                  }
                  Update: {
                    "actions"?: NonNullable<Json>,"added_via"?: string,"analysis_attempts"?: number,"analysis_basis"?: string | null,"analysis_cost_micros"?: number,"analysis_error"?: string | null,"analysis_mode"?: string | null,"analysis_next_try_at"?: string | null,"analysis_status"?: string,"business_id"?: string | null,"business_reason"?: string | null,"category_id"?: string | null,"category_manual"?: boolean,"channel"?: string | null,"created_at"?: string,"duration_sec"?: number | null,"external_id"?: string | null,"fts"?: never,"id"?: string,"key_points"?: NonNullable<Json>,"notes"?: string | null,"origin_list"?: string | null,"published_at"?: string | null,"recategorized_at"?: string | null,"source"?: string,"status"?: string,"summary"?: string | null,"task_id"?: string | null,"thumbnail_url"?: string | null,"tiktok_fetch"?: string | null,"title"?: string,"unavailable"?: boolean,"updated_at"?: string,"upload_duration_sec"?: number | null,"upload_path"?: string | null,"url"?: string,"user_id"?: string,"utility"?: number | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_videos_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "saved_videos_category_id_workspace_id_fkey"
      columns: ["category_id","workspace_id"]
isOneToOne: false
      referencedRelation: "video_categories"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "saved_videos_task_fk"
      columns: ["task_id","workspace_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "saved_videos_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"savings_jars": {
                  Row: {
                    "achieved_at": string | null,"created_at": string,"emoji": string | null,"id": string,"name": string,"notes": string | null,"sort_order": number,"status": string,"target_cents": number | null,"target_date": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "achieved_at"?: string | null,"created_at"?: string,"emoji"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"sort_order"?: number,"status"?: string,"target_cents"?: number | null,"target_date"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "achieved_at"?: string | null,"created_at"?: string,"emoji"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"sort_order"?: number,"status"?: string,"target_cents"?: number | null,"target_date"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_jars_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"savings_moves": {
                  Row: {
                    "amount_cents": number,"created_at": string,"id": string,"jar_id": string,"moved_on": string,"note": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "amount_cents": number,"created_at"?: string,"id"?: string,"jar_id": string,"moved_on": string,"note"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount_cents"?: number,"created_at"?: string,"id"?: string,"jar_id"?: string,"moved_on"?: string,"note"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_moves_jar_id_workspace_id_fkey"
      columns: ["jar_id","workspace_id"]
isOneToOne: false
      referencedRelation: "savings_jars"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "savings_moves_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"share_tokens": {
                  Row: {
                    "created_at": string,"id": string,"last_used_at": string | null,"token_hash": string,"updated_at": string,"user_id": string,"uses": number,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"token_hash": string,"updated_at"?: string,"user_id"?: string,"uses"?: number,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"token_hash"?: string,"updated_at"?: string,"user_id"?: string,"uses"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "share_tokens_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"shirt_dtf_rules": {
                  Row: {
                    "business_id": string,"created_at": string,"dtf_color": string,"id": string,"shirt_color": string,"shirt_color_key": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"dtf_color": string,"id"?: string,"shirt_color": string,"shirt_color_key": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"dtf_color"?: string,"id"?: string,"shirt_color"?: string,"shirt_color_key"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "shirt_dtf_rules_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "shirt_dtf_rules_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_accounts": {
                  Row: {
                    "access_token_enc": string,"account_type": string | null,"avatar_url": string | null,"business_id": string | null,"created_at": string,"display_name": string | null,"external_id": string,"followers_count": number | null,"id": string,"inbox_synced_at": string | null,"last_error": string | null,"last_media_sync_at": string | null,"last_snapshot_on": string | null,"last_sync_at": string | null,"platform": string,"rate_limited_until": string | null,"refresh_expires_at": string | null,"refresh_token_enc": string | null,"scopes": string | null,"status": string,"sync_error": string | null,"token_expires_at": string | null,"updated_at": string,"user_id": string,"username": string | null,"webhook_subscribed": boolean,"workspace_id": string
                  }
                  Insert: {
                    "access_token_enc": string,"account_type"?: string | null,"avatar_url"?: string | null,"business_id"?: string | null,"created_at"?: string,"display_name"?: string | null,"external_id": string,"followers_count"?: number | null,"id"?: string,"inbox_synced_at"?: string | null,"last_error"?: string | null,"last_media_sync_at"?: string | null,"last_snapshot_on"?: string | null,"last_sync_at"?: string | null,"platform": string,"rate_limited_until"?: string | null,"refresh_expires_at"?: string | null,"refresh_token_enc"?: string | null,"scopes"?: string | null,"status"?: string,"sync_error"?: string | null,"token_expires_at"?: string | null,"updated_at"?: string,"user_id"?: string,"username"?: string | null,"webhook_subscribed"?: boolean,"workspace_id": string
                  }
                  Update: {
                    "access_token_enc"?: string,"account_type"?: string | null,"avatar_url"?: string | null,"business_id"?: string | null,"created_at"?: string,"display_name"?: string | null,"external_id"?: string,"followers_count"?: number | null,"id"?: string,"inbox_synced_at"?: string | null,"last_error"?: string | null,"last_media_sync_at"?: string | null,"last_snapshot_on"?: string | null,"last_sync_at"?: string | null,"platform"?: string,"rate_limited_until"?: string | null,"refresh_expires_at"?: string | null,"refresh_token_enc"?: string | null,"scopes"?: string | null,"status"?: string,"sync_error"?: string | null,"token_expires_at"?: string | null,"updated_at"?: string,"user_id"?: string,"username"?: string | null,"webhook_subscribed"?: boolean,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_accounts_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_accounts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_daily": {
                  Row: {
                    "account_id": string,"comments": number | null,"created_at": string,"day": string,"followers": number | null,"id": string,"interactions": number | null,"interactions_total": number | null,"likes": number | null,"profile_views": number | null,"reach": number | null,"saves": number | null,"shares": number | null,"updated_at": string,"views": number | null,"views_total": number | null,"workspace_id": string
                  }
                  Insert: {
                    "account_id": string,"comments"?: number | null,"created_at"?: string,"day": string,"followers"?: number | null,"id"?: string,"interactions"?: number | null,"interactions_total"?: number | null,"likes"?: number | null,"profile_views"?: number | null,"reach"?: number | null,"saves"?: number | null,"shares"?: number | null,"updated_at"?: string,"views"?: number | null,"views_total"?: number | null,"workspace_id": string
                  }
                  Update: {
                    "account_id"?: string,"comments"?: number | null,"created_at"?: string,"day"?: string,"followers"?: number | null,"id"?: string,"interactions"?: number | null,"interactions_total"?: number | null,"likes"?: number | null,"profile_views"?: number | null,"reach"?: number | null,"saves"?: number | null,"shares"?: number | null,"updated_at"?: string,"views"?: number | null,"views_total"?: number | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_daily_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_daily_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_media": {
                  Row: {
                    "account_id": string,"caption": string | null,"comments": number | null,"created_at": string,"external_id": string,"id": string,"interactions": number | null,"likes": number | null,"media_type": string | null,"permalink": string | null,"posted_at": string,"reach": number | null,"saves": number | null,"shares": number | null,"thumbnail_url": string | null,"updated_at": string,"views": number | null,"workspace_id": string
                  }
                  Insert: {
                    "account_id": string,"caption"?: string | null,"comments"?: number | null,"created_at"?: string,"external_id": string,"id"?: string,"interactions"?: number | null,"likes"?: number | null,"media_type"?: string | null,"permalink"?: string | null,"posted_at": string,"reach"?: number | null,"saves"?: number | null,"shares"?: number | null,"thumbnail_url"?: string | null,"updated_at"?: string,"views"?: number | null,"workspace_id": string
                  }
                  Update: {
                    "account_id"?: string,"caption"?: string | null,"comments"?: number | null,"created_at"?: string,"external_id"?: string,"id"?: string,"interactions"?: number | null,"likes"?: number | null,"media_type"?: string | null,"permalink"?: string | null,"posted_at"?: string,"reach"?: number | null,"saves"?: number | null,"shares"?: number | null,"thumbnail_url"?: string | null,"updated_at"?: string,"views"?: number | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_media_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_media_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_messages": {
                  Row: {
                    "attachments": NonNullable<Json>,"author_name": string | null,"body": string,"created_at": string,"direction": string,"error": string | null,"external_id": string | null,"hidden": boolean,"id": string,"send_mode": string | null,"send_status": string | null,"sent_at": string,"thread_id": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "attachments"?: NonNullable<Json>,"author_name"?: string | null,"body"?: string,"created_at"?: string,"direction": string,"error"?: string | null,"external_id"?: string | null,"hidden"?: boolean,"id"?: string,"send_mode"?: string | null,"send_status"?: string | null,"sent_at"?: string,"thread_id": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "attachments"?: NonNullable<Json>,"author_name"?: string | null,"body"?: string,"created_at"?: string,"direction"?: string,"error"?: string | null,"external_id"?: string | null,"hidden"?: boolean,"id"?: string,"send_mode"?: string | null,"send_status"?: string | null,"sent_at"?: string,"thread_id"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_messages_thread_id_workspace_id_fkey"
      columns: ["thread_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_threads"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_messages_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_post_files": {
                  Row: {
                    "created_at": string,"deleted_at": string | null,"id": string,"mime": string,"path": string,"position": number,"post_id": string,"size_bytes": number,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"mime": string,"path": string,"position"?: number,"post_id": string,"size_bytes": number,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"deleted_at"?: string | null,"id"?: string,"mime"?: string,"path"?: string,"position"?: number,"post_id"?: string,"size_bytes"?: number,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_post_files_post_id_workspace_id_fkey"
      columns: ["post_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_post_files_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_post_targets": {
                  Row: {
                    "account_id": string,"attempts": number,"container_id": string | null,"created_at": string,"error": string | null,"external_id": string | null,"id": string,"locked_until": string | null,"mode": string,"next_try_at": string | null,"permalink": string | null,"post_id": string,"privacy": string | null,"published_at": string | null,"status": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "account_id": string,"attempts"?: number,"container_id"?: string | null,"created_at"?: string,"error"?: string | null,"external_id"?: string | null,"id"?: string,"locked_until"?: string | null,"mode"?: string,"next_try_at"?: string | null,"permalink"?: string | null,"post_id": string,"privacy"?: string | null,"published_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "account_id"?: string,"attempts"?: number,"container_id"?: string | null,"created_at"?: string,"error"?: string | null,"external_id"?: string | null,"id"?: string,"locked_until"?: string | null,"mode"?: string,"next_try_at"?: string | null,"permalink"?: string | null,"post_id"?: string,"privacy"?: string | null,"published_at"?: string | null,"status"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_post_targets_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_post_targets_post_id_workspace_id_fkey"
      columns: ["post_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_post_targets_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_posts": {
                  Row: {
                    "business_id": string | null,"caption": string,"caption_instagram": string | null,"caption_tiktok": string | null,"created_at": string,"hashtags": string,"id": string,"media_kind": string,"notes": string | null,"scheduled_at": string | null,"source_video_id": string | null,"status": string,"title": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id"?: string | null,"caption"?: string,"caption_instagram"?: string | null,"caption_tiktok"?: string | null,"created_at"?: string,"hashtags"?: string,"id"?: string,"media_kind"?: string,"notes"?: string | null,"scheduled_at"?: string | null,"source_video_id"?: string | null,"status"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string | null,"caption"?: string,"caption_instagram"?: string | null,"caption_tiktok"?: string | null,"created_at"?: string,"hashtags"?: string,"id"?: string,"media_kind"?: string,"notes"?: string | null,"scheduled_at"?: string | null,"source_video_id"?: string | null,"status"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_posts_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_posts_source_video_id_workspace_id_fkey"
      columns: ["source_video_id","workspace_id"]
isOneToOne: false
      referencedRelation: "saved_videos"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_posts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_saved_replies": {
                  Row: {
                    "body": string,"business_id": string | null,"created_at": string,"id": string,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "body": string,"business_id"?: string | null,"created_at"?: string,"id"?: string,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "body"?: string,"business_id"?: string | null,"created_at"?: string,"id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_saved_replies_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_saved_replies_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"social_threads": {
                  Row: {
                    "account_id": string,"created_at": string,"customer_name": string | null,"external_id": string,"id": string,"kind": string,"labels": (string)[],"last_inbound_at": string | null,"last_message_at": string,"media_caption": string | null,"media_external_id": string | null,"media_permalink": string | null,"media_thumbnail": string | null,"order_id": string | null,"participant_id": string | null,"participant_name": string | null,"participant_username": string | null,"platform": string,"preview": string | null,"status": string,"unread": boolean,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "account_id": string,"created_at"?: string,"customer_name"?: string | null,"external_id": string,"id"?: string,"kind": string,"labels"?: (string)[],"last_inbound_at"?: string | null,"last_message_at"?: string,"media_caption"?: string | null,"media_external_id"?: string | null,"media_permalink"?: string | null,"media_thumbnail"?: string | null,"order_id"?: string | null,"participant_id"?: string | null,"participant_name"?: string | null,"participant_username"?: string | null,"platform": string,"preview"?: string | null,"status"?: string,"unread"?: boolean,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"customer_name"?: string | null,"external_id"?: string,"id"?: string,"kind"?: string,"labels"?: (string)[],"last_inbound_at"?: string | null,"last_message_at"?: string,"media_caption"?: string | null,"media_external_id"?: string | null,"media_permalink"?: string | null,"media_thumbnail"?: string | null,"order_id"?: string | null,"participant_id"?: string | null,"participant_name"?: string | null,"participant_username"?: string | null,"platform"?: string,"preview"?: string | null,"status"?: string,"unread"?: boolean,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_threads_account_id_workspace_id_fkey"
      columns: ["account_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_accounts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_threads_order_id_workspace_id_fkey"
      columns: ["order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "social_threads_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_items": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"match_color": string | null,"match_size": string | null,"min_quantity": number,"name": string,"product_id": string | null,"quantity": number,"unit_cost_cents": number | null,"updated_at": string,"user_id": string,"variant": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"match_color"?: string | null,"match_size"?: string | null,"min_quantity"?: number,"name": string,"product_id"?: string | null,"quantity"?: number,"unit_cost_cents"?: number | null,"updated_at"?: string,"user_id"?: string,"variant"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"match_color"?: string | null,"match_size"?: string | null,"min_quantity"?: number,"name"?: string,"product_id"?: string | null,"quantity"?: number,"unit_cost_cents"?: number | null,"updated_at"?: string,"user_id"?: string,"variant"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_items_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "stock_items_product_id_workspace_id_fkey"
      columns: ["product_id","workspace_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "stock_items_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"stock_movements": {
                  Row: {
                    "business_id": string,"created_at": string,"delta": number,"id": string,"item_key": string,"kind": string,"label": string,"moved_on": string,"order_id": string | null,"order_label": string | null,"reason": string | null,"source": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"delta": number,"id"?: string,"item_key": string,"kind": string,"label": string,"moved_on"?: string,"order_id"?: string | null,"order_label"?: string | null,"reason"?: string | null,"source"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"delta"?: number,"id"?: string,"item_key"?: string,"kind"?: string,"label"?: string,"moved_on"?: string,"order_id"?: string | null,"order_label"?: string | null,"reason"?: string | null,"source"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stock_movements_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "stock_movements_order_fk"
      columns: ["order_id","workspace_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "stock_movements_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"stripe_events": {
                  Row: {
                    "id": string,"received_at": string,"type": string
                  }
                  Insert: {
                    "id": string,"received_at"?: string,"type": string
                  }
                  Update: {
                    "id"?: string,"received_at"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"studio_generations": {
                  Row: {
                    "aspect": string,"cost_eur_micro": number,"cost_usd_micro": number,"created_at": string,"credits": number,"duration_s": number | null,"error": string | null,"expires_at": string | null,"finished_at": string | null,"id": string,"kind": string,"model_id": string,"polls": number,"post_id": string | null,"prompt": string,"provider": string,"provider_request_id": string | null,"ref_consent": boolean,"ref_consent_at": string | null,"ref_path": string | null,"refunded_at": string | null,"response_url": string | null,"result_bytes": number | null,"result_mime": string | null,"result_path": string | null,"status": string,"status_url": string | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "aspect": string,"cost_eur_micro"?: number,"cost_usd_micro"?: number,"created_at"?: string,"credits": number,"duration_s"?: number | null,"error"?: string | null,"expires_at"?: string | null,"finished_at"?: string | null,"id"?: string,"kind": string,"model_id": string,"polls"?: number,"post_id"?: string | null,"prompt": string,"provider"?: string,"provider_request_id"?: string | null,"ref_consent"?: boolean,"ref_consent_at"?: string | null,"ref_path"?: string | null,"refunded_at"?: string | null,"response_url"?: string | null,"result_bytes"?: number | null,"result_mime"?: string | null,"result_path"?: string | null,"status"?: string,"status_url"?: string | null,"updated_at"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "aspect"?: string,"cost_eur_micro"?: number,"cost_usd_micro"?: number,"created_at"?: string,"credits"?: number,"duration_s"?: number | null,"error"?: string | null,"expires_at"?: string | null,"finished_at"?: string | null,"id"?: string,"kind"?: string,"model_id"?: string,"polls"?: number,"post_id"?: string | null,"prompt"?: string,"provider"?: string,"provider_request_id"?: string | null,"ref_consent"?: boolean,"ref_consent_at"?: string | null,"ref_path"?: string | null,"refunded_at"?: string | null,"response_url"?: string | null,"result_bytes"?: number | null,"result_mime"?: string | null,"result_path"?: string | null,"status"?: string,"status_url"?: string | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "studio_generations_model_id_fkey"
      columns: ["model_id"]
isOneToOne: false
      referencedRelation: "studio_models"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "studio_generations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"studio_ledger": {
                  Row: {
                    "amount_cents": number | null,"balance_after": number,"created_at": string,"credits": number,"generation_id": string | null,"gift_key": string | null,"id": string,"kind": string,"note": string | null,"stripe_session_id": string | null,"user_id": string
                  }
                  Insert: {
                    "amount_cents"?: number | null,"balance_after": number,"created_at"?: string,"credits": number,"generation_id"?: string | null,"gift_key"?: string | null,"id"?: string,"kind": string,"note"?: string | null,"stripe_session_id"?: string | null,"user_id": string
                  }
                  Update: {
                    "amount_cents"?: number | null,"balance_after"?: number,"created_at"?: string,"credits"?: number,"generation_id"?: string | null,"gift_key"?: string | null,"id"?: string,"kind"?: string,"note"?: string | null,"stripe_session_id"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "studio_ledger_generation_id_fkey"
      columns: ["generation_id"]
isOneToOne: false
      referencedRelation: "studio_generations"
      referencedColumns: ["id"]
    }
                  ]
                },"studio_models": {
                  Row: {
                    "active": boolean,"aspects": (string)[],"credits_per_unit": number | null,"description": string,"durations": (number)[],"endpoint": string | null,"endpoint_i2v": string | null,"id": string,"kind": string,"label": string,"note": string | null,"price_checked_on": string | null,"price_source": string | null,"provider": string,"sort": number,"style": string,"unit": string,"updated_at": string,"usd_micro_per_unit": number | null
                  }
                  Insert: {
                    "active"?: boolean,"aspects"?: (string)[],"credits_per_unit"?: number | null,"description"?: string,"durations"?: (number)[],"endpoint"?: string | null,"endpoint_i2v"?: string | null,"id": string,"kind": string,"label": string,"note"?: string | null,"price_checked_on"?: string | null,"price_source"?: string | null,"provider"?: string,"sort"?: number,"style": string,"unit": string,"updated_at"?: string,"usd_micro_per_unit"?: number | null
                  }
                  Update: {
                    "active"?: boolean,"aspects"?: (string)[],"credits_per_unit"?: number | null,"description"?: string,"durations"?: (number)[],"endpoint"?: string | null,"endpoint_i2v"?: string | null,"id"?: string,"kind"?: string,"label"?: string,"note"?: string | null,"price_checked_on"?: string | null,"price_source"?: string | null,"provider"?: string,"sort"?: number,"style"?: string,"unit"?: string,"updated_at"?: string,"usd_micro_per_unit"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"studio_settings": {
                  Row: {
                    "buffer_bp": number,"credit_value_micro": number,"id": number,"max_profit_cents": number,"min_profit_cents": number,"packs": (number)[],"stripe_fixed_cents": number,"stripe_percent_bp": number,"updated_at": string,"usd_eur_ppm": number,"vat_bp": number
                  }
                  Insert: {
                    "buffer_bp"?: number,"credit_value_micro"?: number,"id"?: number,"max_profit_cents"?: number,"min_profit_cents"?: number,"packs"?: (number)[],"stripe_fixed_cents"?: number,"stripe_percent_bp"?: number,"updated_at"?: string,"usd_eur_ppm"?: number,"vat_bp"?: number
                  }
                  Update: {
                    "buffer_bp"?: number,"credit_value_micro"?: number,"id"?: number,"max_profit_cents"?: number,"min_profit_cents"?: number,"packs"?: (number)[],"stripe_fixed_cents"?: number,"stripe_percent_bp"?: number,"updated_at"?: string,"usd_eur_ppm"?: number,"vat_bp"?: number
                  }
                  Relationships: [
                    
                  ]
                },"studio_wallets": {
                  Row: {
                    "balance": number,"updated_at": string,"user_id": string
                  }
                  Insert: {
                    "balance"?: number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "balance"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "billing_interval": string,"cancel_at_period_end": boolean,"created_at": string,"current_period_end": string | null,"founder": boolean,"id": string,"plan": string,"status": string,"stripe_customer_id": string,"stripe_price_id": string | null,"stripe_subscription_id": string,"trial_end": string | null,"updated_at": string,"user_id": string
                  }
                  Insert: {
                    "billing_interval": string,"cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"founder"?: boolean,"id"?: string,"plan": string,"status": string,"stripe_customer_id": string,"stripe_price_id"?: string | null,"stripe_subscription_id": string,"trial_end"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "billing_interval"?: string,"cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"founder"?: boolean,"id"?: string,"plan"?: string,"status"?: string,"stripe_customer_id"?: string,"stripe_price_id"?: string | null,"stripe_subscription_id"?: string,"trial_end"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subtasks": {
                  Row: {
                    "created_at": string,"done": boolean,"id": string,"position": number,"task_id": string,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"done"?: boolean,"id"?: string,"position"?: number,"task_id": string,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"done"?: boolean,"id"?: string,"position"?: number,"task_id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subtasks_task_id_workspace_id_fkey"
      columns: ["task_id","workspace_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "subtasks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"taggings": {
                  Row: {
                    "created_at": string,"id": string,"item_id": string,"item_type": string,"tag_id": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"item_id": string,"item_type": string,"tag_id": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"item_id"?: string,"item_type"?: string,"tag_id"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "taggings_tag_id_workspace_id_fkey"
      columns: ["tag_id","workspace_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "taggings_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "color": string,"created_at": string,"id": string,"name": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tags_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "business_id": string | null,"category_id": string | null,"completed_at": string | null,"created_at": string,"due_at": string | null,"due_date": string | null,"due_time": string | null,"external_key": string | null,"folder_id": string | null,"fts": unknown,"goal_id": string | null,"id": string,"notes": string | null,"parent_id": string | null,"priority": number,"recurrence": Json | null,"remind_at": string | null,"reminder_at": string | null,"reminder_minutes_before": number | null,"reminder_mode": string,"repeat": string,"repeat_days": (number)[],"series_id": string | null,"sort_order": number,"spawned_from_id": string | null,"status": string,"stock_key": string | null,"stock_missing": number | null,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id"?: string | null,"category_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_at"?: string | null,"due_date"?: string | null,"due_time"?: string | null,"external_key"?: string | null,"folder_id"?: string | null,"fts"?: never,"goal_id"?: string | null,"id"?: string,"notes"?: string | null,"parent_id"?: string | null,"priority"?: number,"recurrence"?: Json | null,"remind_at"?: string | null,"reminder_at"?: string | null,"reminder_minutes_before"?: number | null,"reminder_mode"?: string,"repeat"?: string,"repeat_days"?: (number)[],"series_id"?: string | null,"sort_order"?: number,"spawned_from_id"?: string | null,"status"?: string,"stock_key"?: string | null,"stock_missing"?: number | null,"title": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string | null,"category_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_at"?: string | null,"due_date"?: string | null,"due_time"?: string | null,"external_key"?: string | null,"folder_id"?: string | null,"fts"?: never,"goal_id"?: string | null,"id"?: string,"notes"?: string | null,"parent_id"?: string | null,"priority"?: number,"recurrence"?: Json | null,"remind_at"?: string | null,"reminder_at"?: string | null,"reminder_minutes_before"?: number | null,"reminder_mode"?: string,"repeat"?: string,"repeat_days"?: (number)[],"series_id"?: string | null,"sort_order"?: number,"spawned_from_id"?: string | null,"status"?: string,"stock_key"?: string | null,"stock_missing"?: number | null,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_category_fk"
      columns: ["category_id","workspace_id"]
isOneToOne: false
      referencedRelation: "video_categories"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_folder_fk"
      columns: ["folder_id","workspace_id"]
isOneToOne: false
      referencedRelation: "folders"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_goal_id_workspace_id_fkey"
      columns: ["goal_id","workspace_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_parent_id_workspace_id_fkey"
      columns: ["parent_id","workspace_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_spawned_from_fk"
      columns: ["spawned_from_id","workspace_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tasks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tracking_links": {
                  Row: {
                    "clicks": number,"code": string,"created_at": string,"dest_kind": string,"dest_value": string,"id": string,"last_click_at": string | null,"post_id": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "clicks"?: number,"code": string,"created_at"?: string,"dest_kind": string,"dest_value": string,"id"?: string,"last_click_at"?: string | null,"post_id": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "clicks"?: number,"code"?: string,"created_at"?: string,"dest_kind"?: string,"dest_value"?: string,"id"?: string,"last_click_at"?: string | null,"post_id"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tracking_links_post_id_workspace_id_fkey"
      columns: ["post_id","workspace_id"]
isOneToOne: false
      referencedRelation: "social_posts"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tracking_links_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tshirt_stocks": {
                  Row: {
                    "business_id": string,"created_at": string,"id": string,"min_quantity": number,"model": string,"quantity": number,"size": string,"unit_cost_cents": number | null,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_id": string,"created_at"?: string,"id"?: string,"min_quantity"?: number,"model": string,"quantity"?: number,"size": string,"unit_cost_cents"?: number | null,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"id"?: string,"min_quantity"?: number,"model"?: string,"quantity"?: number,"size"?: string,"unit_cost_cents"?: number | null,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tshirt_stocks_business_id_workspace_id_fkey"
      columns: ["business_id","workspace_id"]
isOneToOne: false
      referencedRelation: "businesses"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "tshirt_stocks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"user_ui_prefs": {
                  Row: {
                    "business_widgets": NonNullable<Json>,"content_buffer_days": number,"created_at": string,"home_widgets": Json | null,"mobile_tabs": (string)[] | null,"seeded_widgets": (string)[],"show_capture_button": boolean,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "business_widgets"?: NonNullable<Json>,"content_buffer_days"?: number,"created_at"?: string,"home_widgets"?: Json | null,"mobile_tabs"?: (string)[] | null,"seeded_widgets"?: (string)[],"show_capture_button"?: boolean,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "business_widgets"?: NonNullable<Json>,"content_buffer_days"?: number,"created_at"?: string,"home_widgets"?: Json | null,"mobile_tabs"?: (string)[] | null,"seeded_widgets"?: (string)[],"show_capture_button"?: boolean,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_ui_prefs_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"video_categories": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"name": string,"parent_id": string | null,"pinned": boolean,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"parent_id"?: string | null,"pinned"?: boolean,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"parent_id"?: string | null,"pinned"?: boolean,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "video_categories_parent_fk"
      columns: ["parent_id","workspace_id"]
isOneToOne: false
      referencedRelation: "video_categories"
      referencedColumns: ["id","workspace_id"]
    },{
      foreignKeyName: "video_categories_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"waitlist": {
                  Row: {
                    "campaign": string | null,"code": string,"created_at": string,"email": string,"id": string,"ip_hash": string | null,"medium": string | null,"notified_at": string | null,"referrer_id": string | null,"source": string | null,"user_id": string | null
                  }
                  Insert: {
                    "campaign"?: string | null,"code": string,"created_at"?: string,"email": string,"id"?: string,"ip_hash"?: string | null,"medium"?: string | null,"notified_at"?: string | null,"referrer_id"?: string | null,"source"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "campaign"?: string | null,"code"?: string,"created_at"?: string,"email"?: string,"id"?: string,"ip_hash"?: string | null,"medium"?: string | null,"notified_at"?: string | null,"referrer_id"?: string | null,"source"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "waitlist_referrer_id_fkey"
      columns: ["referrer_id"]
isOneToOne: false
      referencedRelation: "waitlist"
      referencedColumns: ["id"]
    }
                  ]
                },"widget_tokens": {
                  Row: {
                    "created_at": string,"id": string,"last_used_at": string | null,"token_hash": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"token_hash": string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_used_at"?: string | null,"token_hash"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "widget_tokens_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_members": {
                  Row: {
                    "created_at": string,"role": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"role"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"role"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_members_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"owner_id": string,"updated_at": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"owner_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"youtube_feeds": {
                  Row: {
                    "created_at": string,"id": string,"last_added": number,"last_checked_at": string | null,"last_error": string | null,"playlist_id": string,"title": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  Insert: {
                    "created_at"?: string,"id"?: string,"last_added"?: number,"last_checked_at"?: string | null,"last_error"?: string | null,"playlist_id": string,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"last_added"?: number,"last_checked_at"?: string | null,"last_error"?: string | null,"playlist_id"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "youtube_feeds_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "affiliate_apply":
{ Args: { "p_code": string,"p_note"?: string }; Returns: {
              "code": string,
"connect_account_id": string | null,
"connect_ready": boolean,
"created_at": string,
"id": string,
"payout_method": string,
"payout_note": string | null,
"percent_bp": number,
"status": string,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "affiliates"
        isOneToOne: true
        isSetofReturn: false
      } },
"affiliate_payout_claim":
{ Args: { "p_affiliate": string,"p_method": string,"p_min_cents": number }; Returns: {
              "affiliate_id": string,
"amount_cents": number,
"attempts": number,
"created_at": string,
"currency": string,
"done_at": string | null,
"error": string | null,
"id": string,
"method": string,
"status": string,
"stripe_id": string | null,
"updated_at": string
            }
                          SetofOptions: {
        from: "*"
        to: "affiliate_payouts"
        isOneToOne: true
        isSetofReturn: false
      } },
"affiliate_payout_finish":
{ Args: { "p_error": string,"p_payout": string,"p_result": string,"p_stripe_id": string }; Returns: undefined
                           },
"ai_recent_calls":
{ Args: { "seconds"?: number,"ws": string }; Returns: number
                           },
"ai_spend":
{ Args: { "p_from": string,"p_to"?: string,"ws": string }; Returns: {
              "calls": number,"cost_micros": number,"feature": string,"input_tokens": number,"output_tokens": number
            }[]
                           },
"ai_spend_total":
{ Args: { "p_from": string,"p_to"?: string }; Returns: number
                           },
"antola_snapshot":
{ Args: { "p_hash": string }; Returns: Json
                           },
"apply_order_stock":
{ Args: { "p_clear"?: boolean,"p_order": string }; Returns: {
              "delta": number,"item_key": string,"label": string,"quantity": number
            }[]
                           },
"apply_workspace_policies":
{ Args: { "tbl": string }; Returns: undefined
                           },
"billing_celebrated":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"billing_has_win":
{ Args: { "p_user": string }; Returns: boolean
                           },
"billing_is_live":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"billing_is_owner":
{ Args: { "p_user": string }; Returns: boolean
                           },
"billing_my_plan_at_least":
{ Args: { "p_min": string }; Returns: boolean
                           },
"billing_phase":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"billing_plan_of":
{ Args: { "p_user": string }; Returns: string
                           },
"billing_sync":
{ Args: Record<PropertyKey, never>; Returns: {
              "celebrated_at": string | null,
"created_at": string,
"first_win_at": string | null,
"paid_trial_used_at": string | null,
"stripe_customer_id": string | null,
"trial_ends_at": string | null,
"trial_reason": string | null,
"trial_started_at": string | null,
"updated_at": string,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "billing_state"
        isOneToOne: true
        isSetofReturn: false
      } },
"bio_click":
{ Args: { "p_link": string }; Returns: boolean
                           },
"bio_inquiry_submit":
{ Args: { "p_budget": string,"p_company": string,"p_email": string,"p_message": string,"p_name": string,"p_slug": string }; Returns: string
                           },
"bio_public":
{ Args: { "p_slug": string }; Returns: Json
                           },
"bio_slug_reserved":
{ Args: { "p_slug": string }; Returns: boolean
                           },
"brand_payment_income_sync":
{ Args: { "p_payment": string }; Returns: undefined
                           },
"business_expenses":
{ Args: { "biz": string,"ws": string }; Returns: {
              "amount_cents": number,
"attachment_path": string | null,
"business_id": string,
"category_id": string | null,
"concept": string | null,
"created_at": string,
"expense_date": string,
"external_id": string | null,
"fts": unknown,
"id": string,
"payment_method": string | null,
"recurrence": string | null,
"recurrence_end": string | null,
"recurring_parent_id": string | null,
"supplier": string | null,
"updated_at": string,
"user_id": string,
"workspace_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "expenses"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_founder_seat":
{ Args: { "p_user": string }; Returns: boolean
                           },
"claim_social_target":
{ Args: { "p_id": string,"p_until": string }; Returns: boolean
                           },
"configure_cron":
{ Args: { "app_url": string,"secret": string }; Returns: string
                           },
"confirm_founder_seat":
{ Args: { "p_subscription": string,"p_user": string }; Returns: boolean
                           },
"email_claim":
{ Args: { "p_ids": (string)[],"p_limit": number,"p_marketing": number }; Returns: {
              "attempts": number,
"category": string,
"created_at": string,
"dedupe_key": string,
"error": string | null,
"id": string,
"kind": string,
"locked_until": string | null,
"params": NonNullable<Json>,
"priority": number,
"provider": string | null,
"provider_id": string | null,
"send_after": string,
"sent_at": string | null,
"status": string,
"template": string,
"to_email": string,
"updated_at": string,
"user_id": string | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "email_log"
        isOneToOne: false
        isSetofReturn: true
      } },
"email_enqueue_waitlist":
{ Args: { "p_campaign": string,"p_kind": string,"p_params": Json,"p_priority_base": number,"p_template": string }; Returns: number
                           },
"email_stats":
{ Args: Record<PropertyKey, never>; Returns: {
              "failed_7d": number,"last_sent_at": string,"queued": number,"sent_month": number,"sent_today": number,"skipped_7d": number
            }[]
                           },
"ensure_profile":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"ensure_profile_for":
{ Args: { "uid": string }; Returns: string
                           },
"expense_shares":
{ Args: { "p_from": string,"p_to": string,"ws": string }; Returns: {
              "amount_cents": number,"business_id": string,"category_id": string,"expense_date": string,"expense_id": string,"origin_business_id": string,"percent_bp": number
            }[]
                           },
"fee_channel_key":
{ Args: { "p": string }; Returns: string
                           },
"founder_seats_left":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"funnel_daily":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "day": string,"event": string,"people": number,"source": string
            }[]
                           },
"funnel_track":
{ Args: { "p_anon": string,"p_campaign": string,"p_event": string,"p_medium": string,"p_path": string,"p_source": string }; Returns: string
                           },
"is_web_channel":
{ Args: { "p": string }; Returns: boolean
                           },
"is_workspace_admin":
{ Args: { "ws": string }; Returns: boolean
                           },
"is_workspace_member":
{ Args: { "ws": string }; Returns: boolean
                           },
"launch_info":
{ Args: Record<PropertyKey, never>; Returns: {
              "launch_at": string,"mode": string,"phase": string,"signups": number
            }[]
                           },
"learn_hearts_step":
{ Args: { "p_delta": number,"p_ws": string }; Returns: {
              "hearts": number,"hearts_at": string
            }[]
                           },
"marketplace_decide":
{ Args: { "p_accept": boolean,"p_app": string }; Returns: string
                           },
"marketplace_fee_cents":
{ Args: { "p_pay": number }; Returns: number
                           },
"marketplace_fee_paid":
{ Args: { "p_amount": number,"p_app": string,"p_payment_intent": string,"p_session": string }; Returns: string
                           },
"marketplace_moderate_brand":
{ Args: { "p_approve": boolean,"p_brand": string,"p_note"?: string }; Returns: string
                           },
"marketplace_offer_counts":
{ Args: { "p_offers": (string)[] }; Returns: {
              "accepted": number,"applied": number,"offer_id": string
            }[]
                           },
"marketplace_withdraw":
{ Args: { "p_app": string }; Returns: boolean
                           },
"materialize_recurring_expenses":
{ Args: { "up_to"?: string,"ws": string }; Returns: number
                           },
"normalize_email":
{ Args: { "p": string }; Returns: string
                           },
"order_fee_for":
{ Args: { "p_business": string,"p_channel": string,"p_total": number,"p_ws": string }; Returns: number
                           },
"owner_user_ids":
{ Args: { "p_emails": (string)[] }; Returns: string[]
                           },
"personal_savings_summary":
{ Args: { "ws": string }; Returns: {
              "expense_cents": number,"has_opening": boolean,"income_cents": number,"opening_cents": number,"owner_pay_cents": number,"saved_cents": number
            }[]
                           },
"post_attribution":
{ Args: { "p_from"?: string,"p_to"?: string,"ws": string }; Returns: {
              "orders_count": number,"post_id": string,"revenue_cents": number
            }[]
                           },
"prefix_tsquery":
{ Args: { "q": string }; Returns: unknown
                           },
"referral_claim":
{ Args: { "p_code": string }; Returns: boolean
                           },
"release_founder_seat":
{ Args: { "p_user": string }; Returns: boolean
                           },
"ruta_activity_days":
{ Args: { "p_since": string,"p_tz"?: string,"p_user": string,"ws": string }; Returns: {
              "day": string
            }[]
                           },
"ruta_facts":
{ Args: { "ws": string }; Returns: Json
                           },
"search_all":
{ Args: { "max_rows"?: number,"q": string,"ws": string }; Returns: {
              "business_id": string,"happened_on": string,"id": string,"kind": string,"rank": number,"snippet": string,"title": string
            }[]
                           },
"seed_default_expense_categories":
{ Args: { "uid": string,"ws": string }; Returns: undefined
                           },
"stats_collections":
{ Args: { "p_business"?: string,"p_from": string,"p_to": string,"ws": string }; Returns: {
              "collected_cents": number,"month": string,"pending_cents": number
            }[]
                           },
"stats_daily":
{ Args: { "p_business"?: string,"p_from": string,"p_to": string,"ws": string }; Returns: {
              "day": string,"expense_cents": number,"income_cents": number,"orders_count": number
            }[]
                           },
"stats_expenses_by_category":
{ Args: { "max_rows"?: number,"p_business"?: string,"p_from": string,"p_to": string,"ws": string }; Returns: {
              "amount_cents": number,"color": string,"label": string
            }[]
                           },
"stats_monthly":
{ Args: { "p_business"?: string,"p_from": string,"p_to": string,"ws": string }; Returns: {
              "expense_cents": number,"income_cents": number,"month": string
            }[]
                           },
"stats_top_products":
{ Args: { "group_by"?: string,"max_rows"?: number,"p_business"?: string,"p_from": string,"p_to": string,"ws": string }; Returns: {
              "label": string,"revenue_cents": number,"units": number
            }[]
                           },
"stats_totals":
{ Args: { "p_business"?: string,"p_from": string,"p_to": string,"ws": string }; Returns: {
              "business_id": string,"expense_cents": number,"income_cents": number,"orders_count": number
            }[]
                           },
"stock_idle":
{ Args: { "p_business"?: string,"ws": string }; Returns: {
              "business_id": string,"entered_on": string,"item_key": string,"kind": string,"last_out_on": string,"name": string,"product_cost_cents": number,"quantity": number,"unit_cost_cents": number,"variant": string
            }[]
                           },
"studio_apply":
{ Args: { "p_delta": number,"p_user": string }; Returns: number
                           },
"studio_gift":
{ Args: { "p_credits": number,"p_key": string,"p_note": string,"p_user": string }; Returns: boolean
                           },
"studio_month_cost":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"studio_refund":
{ Args: { "p_error": string,"p_gen": string,"p_status": string }; Returns: boolean
                           },
"studio_reserve":
{ Args: { "p_aspect": string,"p_cost_eur_micro": number,"p_cost_usd_micro": number,"p_credits": number,"p_duration": number,"p_model": string,"p_prompt": string,"p_ref_consent": boolean,"p_ref_path": string,"p_user": string,"p_ws": string }; Returns: string
                           },
"studio_topup":
{ Args: { "p_amount": number,"p_credits": number,"p_session": string,"p_user": string }; Returns: string
                           },
"submit_lead":
{ Args: { "p_center": string,"p_city": string,"p_contact": string,"p_email": string,"p_message": string,"p_phone": string,"p_role": string,"p_source": string,"p_students": number }; Returns: string
                           },
"sync_web_payment":
{ Args: { "p_order": string }; Returns: undefined
                           },
"track_link_click":
{ Args: { "p_code": string }; Returns: {
              "code": string,"dest_kind": string,"dest_value": string
            }[]
                           },
"user_email":
{ Args: { "p_user": string }; Returns: string
                           },
"waitlist_daily":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "day": string,"people": number,"source": string
            }[]
                           },
"waitlist_founder_priority":
{ Args: { "p_email": string,"p_user": string }; Returns: boolean
                           },
"waitlist_join":
{ Args: { "p_campaign": string,"p_email": string,"p_ip_hash": string,"p_medium": string,"p_ref": string,"p_source": string,"p_user": string }; Returns: {
              "code": string,"status": string
            }[]
                           },
"waitlist_ranking":
{ Args: Record<PropertyKey, never>; Returns: {
              "code": string,"created_at": string,"email": string,"id": string,"invites": number,"rank": number,"seq": number,"user_id": string
            }[]
                           },
"waitlist_status":
{ Args: { "p_code": string,"p_email": string,"p_user": string }; Returns: {
              "code": string,"founder": boolean,"invites": number,"rank": number,"total": number
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
