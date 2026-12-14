-- Enforce tenant identity across every first-class business-graph edge.
create unique index if not exists clients_org_id_id_key on public.clients(organization_id,id);
create unique index if not exists projects_org_id_id_key on public.projects(organization_id,id);
create unique index if not exists tasks_org_id_id_key on public.tasks(organization_id,id);
create unique index if not exists opportunities_org_id_id_key on public.opportunities(organization_id,id);
create unique index if not exists events_org_id_id_key on public.events(organization_id,id);
create unique index if not exists orchestration_cycles_org_id_id_key on public.orchestration_cycles(organization_id,id);
create unique index if not exists recommendations_org_id_id_key on public.recommendations(organization_id,id);
create unique index if not exists agent_tasks_org_id_id_key on public.agent_tasks(organization_id,id);
create unique index if not exists business_directives_org_id_id_key on public.business_directives(organization_id,id);
create unique index if not exists work_requests_org_id_id_key on public.work_requests(organization_id,id);
create unique index if not exists intelligence_conversations_org_id_id_key on public.intelligence_conversations(organization_id,id);

alter table public.projects add constraint projects_client_same_org_fkey foreign key(organization_id,client_id) references public.clients(organization_id,id) not valid;
alter table public.tasks add constraint tasks_client_same_org_fkey foreign key(organization_id,client_id) references public.clients(organization_id,id) not valid;
alter table public.tasks add constraint tasks_project_same_org_fkey foreign key(organization_id,project_id) references public.projects(organization_id,id) not valid;
alter table public.opportunities add constraint opportunities_client_same_org_fkey foreign key(organization_id,client_id) references public.clients(organization_id,id) not valid;
alter table public.opportunities add constraint opportunities_project_same_org_fkey foreign key(organization_id,project_id) references public.projects(organization_id,id) not valid;

alter table public.orchestration_cycles add constraint orchestration_cycle_event_same_org_fkey foreign key(organization_id,trigger_event_id) references public.events(organization_id,id) not valid;
alter table public.recommendations add constraint recommendations_cycle_same_org_fkey foreign key(organization_id,cycle_id) references public.orchestration_cycles(organization_id,id) not valid;
alter table public.business_memory_snapshots add constraint memory_snapshot_cycle_same_org_fkey foreign key(organization_id,cycle_id) references public.orchestration_cycles(organization_id,id) not valid;
alter table public.agent_tasks add constraint agent_tasks_cycle_same_org_fkey foreign key(organization_id,cycle_id) references public.orchestration_cycles(organization_id,id) not valid;
alter table public.agent_runs add constraint agent_runs_cycle_same_org_fkey foreign key(organization_id,cycle_id) references public.orchestration_cycles(organization_id,id) not valid;
alter table public.agent_runs add constraint agent_runs_task_same_org_fkey foreign key(organization_id,agent_task_id) references public.agent_tasks(organization_id,id) not valid;

alter table public.recommendation_evidence add constraint recommendation_evidence_same_org_fkey foreign key(organization_id,recommendation_id) references public.recommendations(organization_id,id) not valid;
alter table public.operations_feed add constraint operations_feed_same_org_fkey foreign key(organization_id,recommendation_id) references public.recommendations(organization_id,id) not valid;
alter table public.recommendation_feedback add constraint recommendation_feedback_same_org_fkey foreign key(organization_id,recommendation_id) references public.recommendations(organization_id,id) not valid;

alter table public.entity_probability_estimates add constraint entity_probability_cycle_same_org_fkey foreign key(organization_id,cycle_id) references public.orchestration_cycles(organization_id,id) not valid;
alter table public.business_health_snapshots add constraint business_health_cycle_same_org_fkey foreign key(organization_id,cycle_id) references public.orchestration_cycles(organization_id,id) not valid;

alter table public.work_requests add constraint work_requests_cycle_same_org_fkey foreign key(organization_id,cycle_id) references public.orchestration_cycles(organization_id,id) not valid;
alter table public.work_requests add constraint work_requests_directive_same_org_fkey foreign key(organization_id,directive_id) references public.business_directives(organization_id,id) not valid;
alter table public.work_feedback add constraint work_feedback_request_same_org_fkey foreign key(organization_id,work_request_id) references public.work_requests(organization_id,id) not valid;
alter table public.intelligence_messages add constraint intelligence_message_conversation_same_org_fkey foreign key(organization_id,conversation_id) references public.intelligence_conversations(organization_id,id) not valid;
alter table public.intelligence_messages add constraint intelligence_message_work_request_same_org_fkey foreign key(organization_id,work_request_id) references public.work_requests(organization_id,id) not valid;

alter table public.projects validate constraint projects_client_same_org_fkey;
alter table public.tasks validate constraint tasks_client_same_org_fkey;
alter table public.tasks validate constraint tasks_project_same_org_fkey;
alter table public.opportunities validate constraint opportunities_client_same_org_fkey;
alter table public.opportunities validate constraint opportunities_project_same_org_fkey;
alter table public.orchestration_cycles validate constraint orchestration_cycle_event_same_org_fkey;
alter table public.recommendations validate constraint recommendations_cycle_same_org_fkey;
alter table public.business_memory_snapshots validate constraint memory_snapshot_cycle_same_org_fkey;
alter table public.agent_tasks validate constraint agent_tasks_cycle_same_org_fkey;
alter table public.agent_runs validate constraint agent_runs_cycle_same_org_fkey;
alter table public.agent_runs validate constraint agent_runs_task_same_org_fkey;
alter table public.recommendation_evidence validate constraint recommendation_evidence_same_org_fkey;
alter table public.operations_feed validate constraint operations_feed_same_org_fkey;
alter table public.recommendation_feedback validate constraint recommendation_feedback_same_org_fkey;
alter table public.entity_probability_estimates validate constraint entity_probability_cycle_same_org_fkey;
alter table public.business_health_snapshots validate constraint business_health_cycle_same_org_fkey;
alter table public.work_requests validate constraint work_requests_cycle_same_org_fkey;
alter table public.work_requests validate constraint work_requests_directive_same_org_fkey;
alter table public.work_feedback validate constraint work_feedback_request_same_org_fkey;
alter table public.intelligence_messages validate constraint intelligence_message_conversation_same_org_fkey;
alter table public.intelligence_messages validate constraint intelligence_message_work_request_same_org_fkey;
