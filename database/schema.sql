-- The Modern Fisher database. Run this in phpMyAdmin (Import tab) or paste it in the SQL tab.
CREATE DATABASE IF NOT EXISTS modern_fisher CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE modern_fisher;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(40) NOT NULL UNIQUE,
  full_name VARCHAR(80) NOT NULL,
  pass_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','editor') NOT NULL DEFAULT 'editor',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS stories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cat ENUM('news','sports','editorial','literary','feature') NOT NULL,
  title VARCHAR(200) NOT NULL,
  summary VARCHAR(400) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  byline VARCHAR(100) NOT NULL,
  pub_date DATE NOT NULL,
  views INT UNSIGNED NOT NULL DEFAULT 0,
  tags VARCHAR(200) NOT NULL DEFAULT '',
  is_lead TINYINT(1) NOT NULL DEFAULT 0,
  image VARCHAR(160) NOT NULL DEFAULT '',
  status ENUM('published','draft') NOT NULL DEFAULT 'published',
  author_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_cat (cat), INDEX idx_date (pub_date), INDEX idx_status (status),
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  story_id INT NOT NULL,
  name VARCHAR(60) NOT NULL,
  body VARCHAR(800) NOT NULL,
  status ENUM('pending','approved') NOT NULL DEFAULT 'pending',
  reply VARCHAR(800) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_story (story_id),
  FOREIGN KEY (story_id) REFERENCES stories(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS coverage_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ref VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL,
  role VARCHAR(40) NOT NULL DEFAULT '',
  contact VARCHAR(120) NOT NULL,
  organization VARCHAR(120) NOT NULL DEFAULT '',
  event_name VARCHAR(150) NOT NULL,
  event_date DATE NOT NULL,
  venue VARCHAR(150) NOT NULL,
  coverage_type VARCHAR(60) NOT NULL DEFAULT '',
  notes TEXT,
  status ENUM('Pending','Approved','Declined','Done') NOT NULL DEFAULT 'Pending',
  reply TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS scores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  team_a VARCHAR(60) NOT NULL, score_a VARCHAR(10) NOT NULL,
  team_b VARCHAR(60) NOT NULL, score_b VARCHAR(10) NOT NULL,
  label VARCHAR(80) NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS newsletters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  note VARCHAR(120) NOT NULL DEFAULT '',
  file VARCHAR(200) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

-- Starting admin account. Username: admin   Password: fisher2026   (change it after the first sign-in)
INSERT INTO users (username, full_name, pass_hash, role) VALUES ('admin','Site Administrator','$2y$12$ItbEt.nIvrSb1lZg9pJLwe.vTv9sLvQ8QH.yB83hSok6g3lh2x7DS','admin');

-- Sample stories (replace or delete them from the admin panel)
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('news','CTU Daanbantayan opens new student services center','The one-stop center brings enrollment, scholarship and records help under one roof.','Sample story. Replace this text with your real article.

The center is expected to shorten waiting lines during enrollment and give students a single place to ask for help.','The Modern Fisher News Desk','2026-11-05',340,'campus, facilities',1,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('news','Second-semester enrollment opens next week','Students are advised to settle clearances before the enrollment period begins.','Sample story. Add the schedule, requirements and contact persons here.

Departments will post their own advising dates on their bulletin boards and Facebook pages.','The Modern Fisher News Desk','2026-11-04',520,'enrollment, campus',1,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('news','Coastal clean-up drive gathers 300 students and faculty','Volunteers collected sacks of plastic along the Daanbantayan shoreline.','Sample story. Describe who joined, where it happened and what was collected.

Organizers said the drive will become a yearly activity.','Community Desk','2026-11-03',210,'community, environment',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('news','Student council election results now posted','The commission on elections released the official tally this afternoon.','Sample story. Add the winners, vote counts and the oath-taking schedule.

Turnout was reported as one of the highest in recent years.','The Modern Fisher News Desk','2026-11-02',290,'election, campus',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('feature','Behind the nets: the students who fish to study','Before sunrise they haul the catch. By eight they are in class.','Sample feature. Tell the story of a student balancing the family boat and the classroom.

Features are longer reads, so use quotes, scenes and details.','Features Section','2026-11-05',460,'students, community',1,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('feature','A day in the life of a campus organization','Inside the planning, the rehearsals and the late-night preparations.','Sample feature. Follow one organization from morning to night.

Add photos by setting img:"yourfile.jpg" on this story.','Features Section','2026-11-01',180,'students, organizations',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('sports','CTU Daanbantayan edges rival in basketball opener, 72–68','A late three-pointer sealed the win in front of a loud home crowd.','Sample report. Add the key plays, top scorers and next game.

The team faces its next opponent on Saturday.','Sports Section','2026-11-05',380,'intramurals, basketball',1,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('sports','Volleyball squad advances to the semifinals','The team won in four sets and will face the top seed next.','Sample report. Add set scores and player notes.

Coaches praised the defense in the fourth set.','Sports Section','2026-11-03',150,'volleyball, intramurals',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('sports','Campus fun run registration opens at the gate','Runners can sign up until Friday. Slots are limited.','Sample report. Add the route, fee and prizes.

Proceeds will fund the sports program.','Sports Section','2026-11-02',120,'fun run, sports',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('editorial','Every student deserves a seat in the computer lab','Limited lab time should not decide who gets a fair shot at learning.','Sample editorial. State the board position clearly in the first paragraph.

Then give evidence, answer the other side and end with a call to action.','The Editorial Board','2026-11-04',410,'opinion, facilities',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('editorial','Why campus journalism still matters','In the age of shares and screenshots, careful reporting is a public service.','Sample column. Write your argument here.

Opinion pieces should be signed and clearly labeled.','Staff Columnist','2026-10-30',190,'opinion',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('literary','Salt and Morning','A poem about the boats that leave before the light.','The boats go out before the light,

and so do I, with books and rope,

the sea a page I cannot write

but read with salt and stubborn hope.','A student writer','2026-11-01',140,'poem, literary',0,'published');
INSERT INTO stories (cat,title,summary,body,byline,pub_date,views,tags,is_lead,status) VALUES ('literary','What the tide taught me','A short essay on patience, loss and coming back.','Sample essay. Paste the work here.

Literary pieces can be poems, short stories, essays or dagli.','A student writer','2026-10-29',110,'essay, literary',0,'published');

-- Sample scoreboard
INSERT INTO scores (team_a,score_a,team_b,score_b,label,sort_order) VALUES ('CTU Daanbantayan','72','Rival University','68','Basketball · Final',0);
INSERT INTO scores (team_a,score_a,team_b,score_b,label,sort_order) VALUES ('CTU Daanbantayan','3','Neighbor College','1','Volleyball · Final',1);
INSERT INTO scores (team_a,score_a,team_b,score_b,label,sort_order) VALUES ('CTU Daanbantayan','2','City Futsal','2','Futsal · Draw',2);

-- Newsletter archive (put the PDF files in the newsletter folder, or upload new ones from the admin panel)
INSERT INTO newsletters (title,note,file,sort_order) VALUES ('1st Semester, AY 2026–2027','Latest issue','newsletter/tmf-2026-27-sem1.pdf',0);
INSERT INTO newsletters (title,note,file,sort_order) VALUES ('2nd Semester, AY 2025–2026','Soft copy','newsletter/tmf-2025-26-sem2.pdf',1);
INSERT INTO newsletters (title,note,file,sort_order) VALUES ('1st Semester, AY 2025–2026','Soft copy','newsletter/tmf-2025-26-sem1.pdf',2);
