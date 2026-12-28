CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT,email TEXT UNIQUE,hash TEXT,role TEXT,created BIGINT);
CREATE TABLE listings(id TEXT PRIMARY KEY,name TEXT,year BIGINT,km BIGINT,price BIGINT,category TEXT,city TEXT,description TEXT,status TEXT,checked BIGINT,updated BIGINT);
CREATE TABLE photos(id TEXT PRIMARY KEY,listing TEXT REFERENCES listings(id),mime TEXT,bytes BYTEA, storage TEXT, seq BIGINT GENERATED ALWAYS AS IDENTITY);
CREATE TABLE items(id TEXT PRIMARY KEY,title TEXT,price BIGINT,kind TEXT,published BIGINT DEFAULT 1);
CREATE TABLE files(id TEXT PRIMARY KEY,title TEXT,type TEXT,parent TEXT,owner TEXT,mime TEXT,created BIGINT);
CREATE TABLE orders(id TEXT PRIMARY KEY,"user" TEXT REFERENCES users(id),kind TEXT,label TEXT,value BIGINT,plate TEXT,status TEXT,created BIGINT,paid BIGINT,pix TEXT,result TEXT,ref TEXT);
CREATE TABLE cases(id TEXT PRIMARY KEY,"user" TEXT REFERENCES users(id),wish TEXT,budget BIGINT,step TEXT,next TEXT,created BIGINT);
CREATE TABLE cars(id TEXT PRIMARY KEY,caseId TEXT REFERENCES cases(id),name TEXT,price BIGINT,link TEXT,status TEXT,notes TEXT);
CREATE TABLE visits(id TEXT PRIMARY KEY,"user" TEXT REFERENCES users(id),plate TEXT,service TEXT,day TEXT,notes TEXT,status TEXT,caseId TEXT,report TEXT);
CREATE TABLE receipts(order_id TEXT PRIMARY KEY REFERENCES orders(id),ref TEXT NOT NULL,kind TEXT NOT NULL,method TEXT NOT NULL,actor TEXT NOT NULL REFERENCES users(id),confirmed BIGINT NOT NULL,UNIQUE(ref,kind));
CREATE INDEX orders_user ON orders("user",status);
CREATE TABLE store_settings(id BIGINT PRIMARY KEY CHECK(id=1), enabled BIGINT NOT NULL CHECK(enabled IN (0,1)));
CREATE TABLE internal_visits(visit TEXT PRIMARY KEY REFERENCES visits(id), vehicle TEXT NOT NULL, customer TEXT NOT NULL);
CREATE TABLE precos_escolha5(id TEXT PRIMARY KEY, anterior BIGINT, novo BIGINT);
CREATE TABLE google_accounts(sub TEXT PRIMARY KEY,"user" TEXT UNIQUE NOT NULL REFERENCES users(id));
CREATE TABLE card_orders(id TEXT PRIMARY KEY REFERENCES orders(id),total BIGINT NOT NULL,url TEXT,payment TEXT UNIQUE);
CREATE TABLE contracts_v3(id TEXT PRIMARY KEY,target TEXT NOT NULL,kind TEXT NOT NULL,buyer TEXT NOT NULL REFERENCES users(id),seller_email TEXT,seller_user TEXT REFERENCES users(id),version BIGINT NOT NULL,created BIGINT NOT NULL,quote TEXT NOT NULL,active BIGINT NOT NULL DEFAULT 1,verified BIGINT,verified_by TEXT,proof TEXT);
CREATE UNIQUE INDEX active_contract_v3 ON contracts_v3(target,kind) WHERE active=1;
CREATE TABLE contract_files_v3(id TEXT PRIMARY KEY,contract TEXT NOT NULL REFERENCES contracts_v3(id),stage TEXT NOT NULL,storage TEXT NOT NULL UNIQUE,sha TEXT NOT NULL,actor TEXT NOT NULL,created BIGINT NOT NULL,UNIQUE(contract,stage));
CREATE TABLE contract_invites_v3(hash TEXT PRIMARY KEY,contract TEXT NOT NULL REFERENCES contracts_v3(id),role TEXT NOT NULL,email TEXT NOT NULL,until BIGINT NOT NULL,revoked BIGINT NOT NULL DEFAULT 0);
CREATE TABLE seller_dispatch(contract TEXT PRIMARY KEY REFERENCES contracts_v3(id),raw TEXT NOT NULL);
CREATE TABLE contract_events_v3(id TEXT PRIMARY KEY,contract TEXT NOT NULL REFERENCES contracts_v3(id),actor TEXT NOT NULL,event TEXT NOT NULL,detail TEXT NOT NULL,at BIGINT NOT NULL);
CREATE TABLE intake(id TEXT PRIMARY KEY,hash TEXT UNIQUE,email TEXT,expires BIGINT,offer TEXT,done BIGINT DEFAULT 0);
CREATE TABLE pending_visit_links(id TEXT PRIMARY KEY REFERENCES intake(id),token TEXT NOT NULL);
CREATE TABLE digital_docs(id TEXT PRIMARY KEY REFERENCES contracts_v3(id),body TEXT,meta TEXT);
CREATE TABLE digital_evidence(contract TEXT REFERENCES digital_docs(id),stage TEXT,info TEXT,PRIMARY KEY(contract,stage), seq BIGINT GENERATED ALWAYS AS IDENTITY);
CREATE TABLE inspector_roles(email TEXT PRIMARY KEY,name TEXT NOT NULL,active BIGINT NOT NULL,changed BIGINT NOT NULL);
CREATE TABLE inspection_templates(kind TEXT PRIMARY KEY,body TEXT NOT NULL,approved BIGINT NOT NULL,version BIGINT NOT NULL);
CREATE TABLE inspection_jobs(visit TEXT PRIMARY KEY REFERENCES visits(id),assignee TEXT NOT NULL DEFAULT '',contract TEXT,contract_version BIGINT,required TEXT,verified BIGINT,verified_by TEXT,created BIGINT NOT NULL);
CREATE TABLE inspection_documents(visit TEXT NOT NULL REFERENCES visits(id),kind TEXT NOT NULL,bytes BYTEA NOT NULL,hash TEXT NOT NULL,uploaded BIGINT NOT NULL,actor TEXT NOT NULL, storage TEXT,PRIMARY KEY(visit,kind));
CREATE TABLE structured_reports(visit TEXT PRIMARY KEY REFERENCES visits(id),author TEXT NOT NULL,template_version BIGINT NOT NULL,checklist TEXT NOT NULL,answers TEXT NOT NULL,vehicle TEXT NOT NULL,km TEXT NOT NULL,conclusion TEXT NOT NULL,notes TEXT NOT NULL,video TEXT NOT NULL,status TEXT NOT NULL,created BIGINT NOT NULL,finished BIGINT,deleted BIGINT,revision BIGINT NOT NULL DEFAULT 0);
CREATE TABLE inspection_document_archive(id TEXT PRIMARY KEY,visit TEXT NOT NULL,kind TEXT NOT NULL,bytes BYTEA NOT NULL,hash TEXT NOT NULL,archived BIGINT NOT NULL,actor TEXT NOT NULL, storage TEXT);
CREATE TABLE inspection_audit(id TEXT PRIMARY KEY,visit TEXT,actor TEXT NOT NULL,event TEXT NOT NULL,detail TEXT NOT NULL,at BIGINT NOT NULL);
CREATE TABLE scanner_files(
  file TEXT PRIMARY KEY,visit TEXT NOT NULL REFERENCES structured_reports(visit),actor TEXT NOT NULL,
  created BIGINT NOT NULL,name TEXT NOT NULL,pages BIGINT NOT NULL,bytes BIGINT NOT NULL,
  revision BIGINT,position BIGINT);
CREATE INDEX scanner_visit ON scanner_files(visit,position);
CREATE TABLE scanner_notes(visit TEXT PRIMARY KEY REFERENCES structured_reports(visit),note TEXT NOT NULL);
CREATE TABLE report_photos(
  file TEXT PRIMARY KEY,visit TEXT NOT NULL REFERENCES structured_reports(visit),actor TEXT NOT NULL,
  created BIGINT NOT NULL,w BIGINT NOT NULL,h BIGINT NOT NULL,bytes BIGINT NOT NULL,
  draft_revision BIGINT,position BIGINT,target TEXT);
CREATE TABLE photo_masters(
    preview TEXT PRIMARY KEY REFERENCES report_photos(file) ON DELETE CASCADE,
    storage TEXT NOT NULL, mime TEXT NOT NULL, size BIGINT NOT NULL, fingerprint TEXT);
CREATE INDEX original_match ON photo_masters(fingerprint) WHERE fingerprint IS NOT NULL;
CREATE INDEX original_refs ON photo_masters(storage);
CREATE INDEX report_photos_visit ON report_photos(visit,position);
CREATE TABLE vehicle_models(id TEXT PRIMARY KEY, name TEXT NOT NULL, meta TEXT NOT NULL);
CREATE TABLE report_maps(visit TEXT PRIMARY KEY REFERENCES structured_reports(visit),file TEXT NOT NULL);
CREATE TABLE included_queries(visit TEXT PRIMARY KEY REFERENCES visits(id),id TEXT UNIQUE,status TEXT,result TEXT);
CREATE TABLE agreements(visit TEXT PRIMARY KEY,credit TEXT UNIQUE,price BIGINT,deposit BIGINT,travel BIGINT,proof TEXT,at BIGINT);
CREATE TABLE manual_clients(
   id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 150),
   phone TEXT NOT NULL CHECK(length(phone) IN (10,11) AND phone ~ '^[0-9]+$'),
   cpf TEXT, email TEXT, created BIGINT NOT NULL,
   cpf_key TEXT UNIQUE);
CREATE TABLE manual_visits(
   visit TEXT PRIMARY KEY REFERENCES internal_visits(visit) ON DELETE CASCADE,
   contact TEXT NOT NULL REFERENCES manual_clients(id));
CREATE INDEX manual_by_contact ON manual_visits(contact);
CREATE INDEX manual_recent ON manual_clients(created DESC,id);
CREATE INDEX users_by_role ON users(role,created DESC);
CREATE INDEX visits_by_user ON visits("user",status);
CREATE INDEX visits_day ON visits(day DESC);
CREATE INDEX orders_ref_kind ON orders(ref,kind,paid);
CREATE INDEX visits_status_day ON visits(status,day);
CREATE INDEX orders_paid_month ON orders(paid,value) WHERE paid IS NOT NULL;
CREATE INDEX orders_recent ON orders(created DESC);
CREATE INDEX orders_client_paid ON orders("user",paid) WHERE paid IS NOT NULL;
CREATE INDEX cases_by_user ON cases("user");
CREATE INDEX files_parent ON files(parent);
CREATE INDEX photos_listing ON photos(listing);
CREATE INDEX contracts_target ON contracts_v3(target,active,kind);
CREATE INDEX contracts_buyer ON contracts_v3(buyer,active,created DESC);
CREATE INDEX contracts_seller ON contracts_v3(seller_user,active,created DESC);
CREATE INDEX intake_pending ON intake(expires) WHERE done=0;
CREATE INDEX jobs_assignee ON inspection_jobs(assignee);
CREATE INDEX photo_expiry ON report_photos(created) WHERE draft_revision IS NOT NULL;
CREATE UNIQUE INDEX manual_by_name ON manual_clients(phone,lower(name));
CREATE INDEX visits_case ON visits(caseId);
CREATE INDEX checks_by_visit ON inspection_audit(visit,at);
CREATE INDEX contract_history ON contract_events_v3(contract,at);
CREATE INDEX lookup_paid ON orders("user",plate,created DESC) WHERE kind='placa';
CREATE INDEX access_files ON files(owner,type,parent);
CREATE INDEX listings_updated ON listings(updated DESC);
CREATE INDEX listing_pics ON photos(listing,seq DESC);
CREATE INDEX seller_email ON contracts_v3(seller_email);
CREATE INDEX statements_by_visit ON inspection_document_archive(visit);
CREATE TABLE schema_versions(version INT PRIMARY KEY,installed_at TIMESTAMPTZ NOT NULL DEFAULT now(),key_check TEXT NOT NULL);
CREATE TABLE admin_log(seq BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, recorded TIMESTAMPTZ DEFAULT clock_timestamp(), operation TEXT NOT NULL, entity TEXT NOT NULL, db_actor TEXT NOT NULL, app_actor TEXT NOT NULL);
CREATE INDEX audit_time ON admin_log(recorded);
CREATE FUNCTION record_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 INSERT INTO public.admin_log(operation,entity,db_actor,app_actor) VALUES(TG_OP,TG_TABLE_NAME,session_user,coalesce(nullif(current_setting('inspecar.actor',true),''),'system'));
 RETURN NULL;
END $$;
CREATE TRIGGER audit_manual_clients AFTER INSERT OR UPDATE OR DELETE ON manual_clients FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_manual_visits AFTER INSERT OR UPDATE OR DELETE ON manual_visits FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_visits AFTER INSERT OR UPDATE OR DELETE ON visits FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_receipts AFTER INSERT OR UPDATE OR DELETE ON receipts FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_orders AFTER INSERT OR UPDATE OR DELETE ON orders FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_contracts_v3 AFTER INSERT OR UPDATE OR DELETE ON contracts_v3 FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_users AFTER INSERT OR UPDATE OR DELETE ON users FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_google_accounts AFTER INSERT OR UPDATE OR DELETE ON google_accounts FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_items AFTER INSERT OR UPDATE OR DELETE ON items FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_inspector_roles AFTER INSERT OR UPDATE OR DELETE ON inspector_roles FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_structured_reports AFTER INSERT OR UPDATE OR DELETE ON structured_reports FOR EACH ROW EXECUTE FUNCTION record_admin();
CREATE TRIGGER audit_cases AFTER INSERT OR UPDATE OR DELETE ON cases FOR EACH ROW EXECUTE FUNCTION record_admin();
