-- Every admin sees and can work on everything, whoever created it.
--
-- These tables came from the WhatsApp CRM merge with "own rows only" rules
-- (user_id = auth.uid()), so a broadcast, template, automation, flow or pipeline
-- made by one admin was invisible to the other five. Contacts, conversations,
-- messages, tags, settings and API keys are already shared through the account,
-- so they are not touched here. wacrm_notifications and push_tokens stay
-- personal on purpose (each person's own alerts / device).
--
-- is_admin() = the signed-in user's profile has role 'admin'.

-- broadcasts
DROP POLICY IF EXISTS "Users can manage own broadcasts" ON public.broadcasts;
CREATE POLICY "Admins manage all broadcasts" ON public.broadcasts
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can manage broadcast recipients" ON public.broadcast_recipients;
CREATE POLICY "Admins manage all broadcast recipients" ON public.broadcast_recipients
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- message templates
DROP POLICY IF EXISTS "Users can manage own templates" ON public.message_templates;
CREATE POLICY "Admins manage all templates" ON public.message_templates
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- automations
DROP POLICY IF EXISTS "Users can manage own automations" ON public.automations;
CREATE POLICY "Admins manage all automations" ON public.automations
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can manage steps of own automations" ON public.automation_steps;
CREATE POLICY "Admins manage all automation steps" ON public.automation_steps
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can view own automation logs" ON public.automation_logs;
CREATE POLICY "Admins manage all automation logs" ON public.automation_logs
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- flows
DROP POLICY IF EXISTS "Users can manage own flows" ON public.flows;
CREATE POLICY "Admins manage all flows" ON public.flows
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users manage nodes on their flows" ON public.flow_nodes;
CREATE POLICY "Admins manage all flow nodes" ON public.flow_nodes
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users see own flow runs" ON public.flow_runs;
CREATE POLICY "Admins see all flow runs" ON public.flow_runs
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Users see events on their runs" ON public.flow_run_events;
CREATE POLICY "Admins see all flow run events" ON public.flow_run_events
  FOR SELECT USING (public.is_admin());

-- pipelines
DROP POLICY IF EXISTS "Users can manage own pipelines" ON public.pipelines;
CREATE POLICY "Admins manage all pipelines" ON public.pipelines
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can manage pipeline stages" ON public.pipeline_stages;
CREATE POLICY "Admins manage all pipeline stages" ON public.pipeline_stages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- custom fields, contact notes and custom values
DROP POLICY IF EXISTS "Users can manage own custom fields" ON public.custom_fields;
CREATE POLICY "Admins manage all custom fields" ON public.custom_fields
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can manage own notes" ON public.contact_notes;
CREATE POLICY "Admins manage all contact notes" ON public.contact_notes
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can manage custom values" ON public.contact_custom_values;
CREATE POLICY "Admins manage all contact custom values" ON public.contact_custom_values
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- inbox message reactions: everyone sees them; a reaction can only be changed
-- or removed by the admin who added it.
DROP POLICY IF EXISTS "Users see reactions on their conversations" ON public.message_reactions;
DROP POLICY IF EXISTS "Users insert reactions on their conversations" ON public.message_reactions;
DROP POLICY IF EXISTS "Users update their own agent reactions" ON public.message_reactions;
DROP POLICY IF EXISTS "Users delete their own agent reactions" ON public.message_reactions;
CREATE POLICY "Admins see all reactions" ON public.message_reactions
  FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins add reactions" ON public.message_reactions
  FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Admins change their own reactions" ON public.message_reactions
  FOR UPDATE USING (public.is_admin() AND actor_type = 'agent' AND actor_id = auth.uid());
CREATE POLICY "Admins remove their own reactions" ON public.message_reactions
  FOR DELETE USING (public.is_admin() AND actor_type = 'agent' AND actor_id = auth.uid());
