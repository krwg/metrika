export type KbRole = 'admin' | 'user' | 'operator';

export type KbSection =
  | 'start'
  | 'roles'
  | 'procedures'
  | 'warehouse'
  | 'ops'
  | 'admin'
  | 'faq';

export type KbArticle = {
  id: string;
  thesis: string;
  title: string;
  roles: KbRole[];
  body: string;
  section?: KbSection;
  steps?: string[];
  tip?: string;
  warn?: string;
  procedureId?: string;
};
