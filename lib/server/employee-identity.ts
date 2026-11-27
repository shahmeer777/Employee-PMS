const names = `Sana Iqbal|Danish Ali|Ayesha Siddiqui|Zain Ahmed|Hira Ansari|Usman Raza|Mariam Farooq|Hamza Bashir|Iqra Malik|Bilal Yousuf
Nadia Kazmi|Omar Latif|Mahnoor Tariq|Salman Ashraf|Fatima Rizvi|Saad Javed|Sadia Hassan|Waleed Aslam|Areeba Akhtar|Hasan Zaidi
Farhan Qureshi|Shahzaib Mir|Mehwish Ali|Ahmed Memon|Ramsha Khan|Ali Hasnain|Zoya Abbas|Fawad Jamil|Samina Arif|Taimur Rasheed
Saira Awan|Zeeshan Butt|Anum Siddiq|Daniyal Shah|Tooba Masood|Haris Zafar|Kiran Yusuf|Rameez Aziz|Rafia Saeed|Shayan Khalid
Rabia Naeem|Talha Nadeem|Eman Saleem|Faisal Hamid|Urooj Asghar|Mustafa Haider|Maha Rehman|Faizan Lodhi|Nimra Saqlain|Hammad Waseem
Amna Tanveer|Adil Hashmi|Minal Baig|Junaid Ghani|Sehrish Nawaz|Huzaifa Ilyas|Anila Mirza|Shoaib Asif|Aleena Sadiq|Umar Sarwar
Zunaira Akram|Sameer Shafi|Farah Hafeez|Yasir Hanif|Kanza Junaid|Noman Ayub|Erum Sajjad|Asad Niaz|Zehra Kirmani|Moiz Aftab
Laila Baloch|Ammar Bhatti|Alina Sattar|Rafay Shams|Nida Haroon|Waqas Dar|Beenish Talib|Saif Jamal|Fariha Habib|Arsalan Sheikh
Zara Nisar|Adeel Afridi|Amina Gilani|Mohsin Wali|Hafsa Nasir|Fahad Munir|Sumbul Zahid|Sikandar Ali|Naila Akbar|Imran Khattak
Mishal Saqib|Shiraz Anwar|Ifrah Zuberi|Rehan Sami|Eshal Qadir|Kamran Khurshid|Madiha Shabbir|Raza Bukhari|Afshan Jatoi|Anas Paracha`.split(/[|\n]/);

export function employeeIdentity(number: number) {
  const name = names[number - 1];
  const email = number === 2 ? "danish@engro.com" : name.toLowerCase().replace(" ", ".") + "@engro.example";
  return {name, email, avatar: name.split(" ").map(part => part[0]).join("")};
}
