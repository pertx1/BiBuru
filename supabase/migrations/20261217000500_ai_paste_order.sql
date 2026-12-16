-- IA (rama IA, 17/12): dos usos nuevos de la IA que cuentan en el presupuesto (`ai_usage.feature`):
--   paste_order = «Pega el chat y Buru apunta el pedido» (Nuevo pedido),
--   script      = guion o texto de una publicación (Crear).
-- Solo amplía la lista permitida (aditiva). Si otra rama también la amplía, su lista debe incluir estos dos valores.
alter table public.ai_usage drop constraint ai_usage_feature_check;
alter table public.ai_usage add constraint ai_usage_feature_check
  check (feature in ('classify', 'chat', 'voice', 'video', 'video_light', 'brief', 'news', 'mail', 'review', 'recategorize', 'paste_order', 'script'));
