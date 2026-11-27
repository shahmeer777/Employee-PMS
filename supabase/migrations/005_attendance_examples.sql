-- Frozen classroom fixture corresponding to attendanceExamples(). Only matching demo
-- identities are eligible. Existing attendance entries retain their original values.
begin;
with identities(employee_number, full_name, email) as (
  values
    (1, 'Sana Iqbal', 'sana.iqbal@engro.example'),
    (2, 'Danish Ali', 'danish@engro.com'),
    (3, 'Ayesha Siddiqui', 'ayesha.siddiqui@engro.example'),
    (4, 'Zain Ahmed', 'zain.ahmed@engro.example'),
    (5, 'Hira Ansari', 'hira.ansari@engro.example'),
    (6, 'Usman Raza', 'usman.raza@engro.example'),
    (7, 'Mariam Farooq', 'mariam.farooq@engro.example'),
    (8, 'Hamza Bashir', 'hamza.bashir@engro.example'),
    (9, 'Iqra Malik', 'iqra.malik@engro.example'),
    (10, 'Bilal Yousuf', 'bilal.yousuf@engro.example'),
    (11, 'Nadia Kazmi', 'nadia.kazmi@engro.example'),
    (12, 'Omar Latif', 'omar.latif@engro.example'),
    (13, 'Mahnoor Tariq', 'mahnoor.tariq@engro.example'),
    (14, 'Salman Ashraf', 'salman.ashraf@engro.example'),
    (15, 'Fatima Rizvi', 'fatima.rizvi@engro.example'),
    (16, 'Saad Javed', 'saad.javed@engro.example'),
    (17, 'Sadia Hassan', 'sadia.hassan@engro.example'),
    (18, 'Waleed Aslam', 'waleed.aslam@engro.example'),
    (19, 'Areeba Akhtar', 'areeba.akhtar@engro.example'),
    (20, 'Hasan Zaidi', 'hasan.zaidi@engro.example'),
    (21, 'Farhan Qureshi', 'farhan.qureshi@engro.example'),
    (22, 'Shahzaib Mir', 'shahzaib.mir@engro.example'),
    (23, 'Mehwish Ali', 'mehwish.ali@engro.example'),
    (24, 'Ahmed Memon', 'ahmed.memon@engro.example'),
    (25, 'Ramsha Khan', 'ramsha.khan@engro.example'),
    (26, 'Ali Hasnain', 'ali.hasnain@engro.example'),
    (27, 'Zoya Abbas', 'zoya.abbas@engro.example'),
    (28, 'Fawad Jamil', 'fawad.jamil@engro.example'),
    (29, 'Samina Arif', 'samina.arif@engro.example'),
    (30, 'Taimur Rasheed', 'taimur.rasheed@engro.example'),
    (31, 'Saira Awan', 'saira.awan@engro.example'),
    (32, 'Zeeshan Butt', 'zeeshan.butt@engro.example'),
    (33, 'Anum Siddiq', 'anum.siddiq@engro.example'),
    (34, 'Daniyal Shah', 'daniyal.shah@engro.example'),
    (35, 'Tooba Masood', 'tooba.masood@engro.example'),
    (36, 'Haris Zafar', 'haris.zafar@engro.example'),
    (37, 'Kiran Yusuf', 'kiran.yusuf@engro.example'),
    (38, 'Rameez Aziz', 'rameez.aziz@engro.example'),
    (39, 'Rafia Saeed', 'rafia.saeed@engro.example'),
    (40, 'Shayan Khalid', 'shayan.khalid@engro.example'),
    (41, 'Rabia Naeem', 'rabia.naeem@engro.example'),
    (42, 'Talha Nadeem', 'talha.nadeem@engro.example'),
    (43, 'Eman Saleem', 'eman.saleem@engro.example'),
    (44, 'Faisal Hamid', 'faisal.hamid@engro.example'),
    (45, 'Urooj Asghar', 'urooj.asghar@engro.example'),
    (46, 'Mustafa Haider', 'mustafa.haider@engro.example'),
    (47, 'Maha Rehman', 'maha.rehman@engro.example'),
    (48, 'Faizan Lodhi', 'faizan.lodhi@engro.example'),
    (49, 'Nimra Saqlain', 'nimra.saqlain@engro.example'),
    (50, 'Hammad Waseem', 'hammad.waseem@engro.example'),
    (51, 'Amna Tanveer', 'amna.tanveer@engro.example'),
    (52, 'Adil Hashmi', 'adil.hashmi@engro.example'),
    (53, 'Minal Baig', 'minal.baig@engro.example'),
    (54, 'Junaid Ghani', 'junaid.ghani@engro.example'),
    (55, 'Sehrish Nawaz', 'sehrish.nawaz@engro.example'),
    (56, 'Huzaifa Ilyas', 'huzaifa.ilyas@engro.example'),
    (57, 'Anila Mirza', 'anila.mirza@engro.example'),
    (58, 'Shoaib Asif', 'shoaib.asif@engro.example'),
    (59, 'Aleena Sadiq', 'aleena.sadiq@engro.example'),
    (60, 'Umar Sarwar', 'umar.sarwar@engro.example'),
    (61, 'Zunaira Akram', 'zunaira.akram@engro.example'),
    (62, 'Sameer Shafi', 'sameer.shafi@engro.example'),
    (63, 'Farah Hafeez', 'farah.hafeez@engro.example'),
    (64, 'Yasir Hanif', 'yasir.hanif@engro.example'),
    (65, 'Kanza Junaid', 'kanza.junaid@engro.example'),
    (66, 'Noman Ayub', 'noman.ayub@engro.example'),
    (67, 'Erum Sajjad', 'erum.sajjad@engro.example'),
    (68, 'Asad Niaz', 'asad.niaz@engro.example'),
    (69, 'Zehra Kirmani', 'zehra.kirmani@engro.example'),
    (70, 'Moiz Aftab', 'moiz.aftab@engro.example'),
    (71, 'Laila Baloch', 'laila.baloch@engro.example'),
    (72, 'Ammar Bhatti', 'ammar.bhatti@engro.example'),
    (73, 'Alina Sattar', 'alina.sattar@engro.example'),
    (74, 'Rafay Shams', 'rafay.shams@engro.example'),
    (75, 'Nida Haroon', 'nida.haroon@engro.example'),
    (76, 'Waqas Dar', 'waqas.dar@engro.example'),
    (77, 'Beenish Talib', 'beenish.talib@engro.example'),
    (78, 'Saif Jamal', 'saif.jamal@engro.example'),
    (79, 'Fariha Habib', 'fariha.habib@engro.example'),
    (80, 'Arsalan Sheikh', 'arsalan.sheikh@engro.example'),
    (81, 'Zara Nisar', 'zara.nisar@engro.example'),
    (82, 'Adeel Afridi', 'adeel.afridi@engro.example'),
    (83, 'Amina Gilani', 'amina.gilani@engro.example'),
    (84, 'Mohsin Wali', 'mohsin.wali@engro.example'),
    (85, 'Hafsa Nasir', 'hafsa.nasir@engro.example'),
    (86, 'Fahad Munir', 'fahad.munir@engro.example'),
    (87, 'Sumbul Zahid', 'sumbul.zahid@engro.example'),
    (88, 'Sikandar Ali', 'sikandar.ali@engro.example'),
    (89, 'Naila Akbar', 'naila.akbar@engro.example'),
    (90, 'Imran Khattak', 'imran.khattak@engro.example'),
    (91, 'Mishal Saqib', 'mishal.saqib@engro.example'),
    (92, 'Shiraz Anwar', 'shiraz.anwar@engro.example'),
    (93, 'Ifrah Zuberi', 'ifrah.zuberi@engro.example'),
    (94, 'Rehan Sami', 'rehan.sami@engro.example'),
    (95, 'Eshal Qadir', 'eshal.qadir@engro.example'),
    (96, 'Kamran Khurshid', 'kamran.khurshid@engro.example'),
    (97, 'Madiha Shabbir', 'madiha.shabbir@engro.example'),
    (98, 'Raza Bukhari', 'raza.bukhari@engro.example'),
    (99, 'Afshan Jatoi', 'afshan.jatoi@engro.example'),
    (100, 'Anas Paracha', 'anas.paracha@engro.example')
), classroom as (
  select i.employee_number, e.id, e."joiningDate" as joined, e.status as profile_status
  from identities i
  join public.employees e on e.id = 'NX-' || lpad(i.employee_number::text, 3, '0')
    and e.name = i.full_name and e.email = i.email
  where exists (select 1 from public.organization_settings s
                where s.id = 'organization' and s.name = 'Engro Holdings')
    and exists (select 1 from public.employees marker where marker.id = 'NX-001'
                and marker.name = 'Sana Iqbal' and marker.email = 'sana.iqbal@engro.example')
), weekdays as (
  select date '2026-06-01' + day_offset as work_date,
         (day_offset / 7) * 5 + day_offset % 7 as workday
  from generate_series(0, date '2026-11-27' - date '2026-06-01') as dates(day_offset)
  where day_offset % 7 < 5
), eligible as (
  select c.*, w.*, w.work_date = date '2026-11-27' as last_day,
         employee_number * 31 + workday * 19 + (employee_number % 7) * (workday % 11) as variation
  from classroom c cross join weekdays w
  where w.work_date >= c.joined and
    (c.profile_status is distinct from 'Inactive' or w.workday < 84 + c.employee_number % 25)
), daily as (
  select *,
    case
      when last_day and profile_status = 'On Leave' then
        case when employee_number % 2 = 1 then 'Sick leave' else 'Casual leave' end
      when last_day and employee_number = 21 then 'Half day'
      when last_day and employee_number = 22 then 'Absent'
      when last_day and employee_number in (1,2) then 'Present'
      when (workday + employee_number * 17) % 53 = 0 then 'Sick leave'
      when (workday + employee_number * 11) % 47 = 0 then 'Casual leave'
      when (workday + employee_number * 7) % 67 = 0 then 'Absent'
      when (workday + employee_number * 13) % 43 = 0 then 'Half day'
      else 'Present'
    end as attendance_status,
    case when (last_day and employee_number = 2)
        or (not (last_day and employee_number = 1) and variation % 8 = 0)
      then 551 + variation % 37 else 518 + variation % 33 end as minutes
  from eligible
)
insert into public.office_attendance (employee_id, work_date, status, check_in)
select id, work_date, attendance_status,
       case when attendance_status in ('Present','Half day') then
         lpad((minutes / 60)::text,2,'0') || ':' || lpad((minutes % 60)::text,2,'0') end
from daily
on conflict (employee_id, work_date) do nothing;
commit;
