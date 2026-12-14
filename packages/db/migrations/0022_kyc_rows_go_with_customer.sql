-- Custom SQL migration file, put your code below! --
-- Only the purge deletes a KYC note, fact or AI analysis, not REPLACE (NER6-A6, ADR-0008 phụ lục
-- 15/12/2026): a row goes once its customer is gone; only the purge, foreign keys off, deletes one.
DROP TRIGGER `kyc_notes_no_delete`;
--> statement-breakpoint
CREATE TRIGGER `kyc_notes_no_delete` BEFORE DELETE ON `kyc_notes`
WHEN EXISTS (SELECT 1 FROM `customers` WHERE `id` = OLD.`customer_id`)
BEGIN
	SELECT RAISE(ABORT, 'kyc_notes is append-only');
END;
--> statement-breakpoint
DROP TRIGGER `kyc_facts_no_delete`;
--> statement-breakpoint
CREATE TRIGGER `kyc_facts_no_delete` BEFORE DELETE ON `kyc_facts`
WHEN EXISTS (SELECT 1 FROM `customers` WHERE `id` = OLD.`customer_id`)
BEGIN
	SELECT RAISE(ABORT, 'kyc_facts is append-only apart from its status');
END;
--> statement-breakpoint
DROP TRIGGER `ai_analyses_no_delete`;
--> statement-breakpoint
CREATE TRIGGER `ai_analyses_no_delete` BEFORE DELETE ON `ai_analyses`
WHEN EXISTS (SELECT 1 FROM `customers` WHERE `id` = OLD.`customer_id`)
BEGIN
	SELECT RAISE(ABORT, 'ai_analyses is append-only');
END;
