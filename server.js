const express = require('express');
const cors = require('cors');
const nodemailer = require("nodemailer");
const db = require("./src/db/db");

const app = express();
app.use(cors());
app.use(express.json());
let otpStore = {}; 


app.get('/', (req, res) => {
  res.send("Server is running ");
});


app.listen(5000, () => {
  console.log("Server running on port 5000");
});


//API START 

// ===== VISITOR API =====
app.post("/visitor", (req, res) => {
  const { id, name, email, purpose, phone } = req.body;

  if (!id || !name || !email || !purpose || !phone) {
    return res.status(400).send("All fields are required");
  }

  // 1️ Insert into Person
  const personQuery = `
    INSERT INTO Person (Person_id, person_name, Email_id)
    VALUES (?, ?, ?)
  `;

  db.query(personQuery, [id, name, email], (err) => {
    if (err) {
      console.error("Person Insert Error:", err);
      return res
        .status(500)
        .send("Error inserting into Person: " + err.sqlMessage);
    }

    // 2️ Insert into Visitor
    const visitorQuery = `
      INSERT INTO Visitor (Visitor_id, Name, purpose, phone_no)
      VALUES (?, ?, ?, ?)
    `;

    db.query(visitorQuery, [id, name, purpose, phone], (err2) => {
      if (err2) {
        console.error("Visitor Insert Error:", err2);
        return res
          .status(500)
          .send("Error inserting into Visitor: " + err2.sqlMessage);
      }

      // 3️ Insert into Entry_log 
      const logQuery = `
        INSERT INTO Entry_log (Log_id, Person_type)
        VALUES (?, 'Visitor')
      `;

      db.query(logQuery, [id], (err3) => {
        if (err3) {
          console.error("Log Insert Error:", err3);
          return res
            .status(500)
            .send("Error inserting into Entry_log: " + err3.sqlMessage);
        }

        res.send("Visitor added and log created.");
      });
    });
  });
});

// SEND OTP
app.post("/send", async (req, res) => {
  const { email } = req.body;

  if (!email) return res.status(400).send("Email required");

  const now = Date.now();

  // ❗ Restrict resend for 2 minutes (120000 ms)
  if (otpStore[email] && now - otpStore[email].time < 120000) {
    return res.send("Wait 2 minutes before requesting new OTP");
  }

  const otp = Math.floor(100000 + Math.random() * 900000);

  otpStore[email] = {
    otp,
    time: now,
  };

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: "********",
      pass: "********",
    },
  });

  const mailOptions = {
    from: "inori.yadav@gmail.com",
    to: email,
    subject: "Visitor OTP Verification",
    text: `Your OTP is ${otp}`,
  };

  try {
    await transporter.sendMail(mailOptions);

    console.log("OTP:", otp);

    res.send("OTP Sent Successfully");
  } catch (err) {
    console.log(err);
    res.status(500).send("Error sending OTP");
  }
});


// GET OTP CHECK

app.post("/verify", (req, res) => {
  const { email, otp } = req.body;

  if (!otpStore[email]) {
    return res.json({ success: false, message: "No OTP found" });
  }

  const now = Date.now();

  // Expire after 2 minutes
  if (now - otpStore[email].time > 120000) {
    delete otpStore[email];
    return res.json({ success: false, message: "OTP Expired" });
  }

  if (otpStore[email].otp == otp) {
    delete otpStore[email];

    return res.json({ success: true, message: "OTP Verified" });
  } else {
    return res.json({ success: false, message: "Invalid OTP" });
  }
});

//Student Entry
app.get('/students/dept-wise', (req, res) => {

  const query = `
    SELECT 
      p.Person_id AS Student_id,
      p.person_name AS name,
      p.Email_id AS email,
      s.dept AS department,
      e.Entry_Time,
      e.Exit_Time
    FROM Entry_log e
    JOIN Person p ON e.Log_id = p.Person_id
    JOIN STUDENT s ON p.Person_id = s.PRN
    WHERE DATE(e.Entry_Time) = CURDATE()
    ORDER BY e.Entry_Time DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.log(err);
      return res.send("Error fetching student data");
    }

    res.json(result);
  });

});
//SEE THE FAACULTY ENTERED

app.get('/faculty/today', (req, res) => {

  const query = `
    SELECT 
      p.Person_id AS Faculty_id,
      p.person_name AS name,
      p.Email_id AS email,
      f.dept AS department,
      e.Entry_Time,
      e.Exit_Time
    FROM Entry_log e
    JOIN Person p ON e.Log_id = p.Person_id
    JOIN FACULTY f ON p.Person_id = f.Faculty_id
    WHERE DATE(e.Entry_Time) = CURDATE()
    ORDER BY e.Entry_Time DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.error("FACULTY FETCH ERROR:", err);
      return res.status(500).json({
        message: "Error fetching faculty data ❌",
        error: err.message
      });
    }

    return res.json(result);
  });

});

//SEE THE EMPLOYEE ENTERED
app.get('/employee/today', (req, res) => {

  const query = `
    SELECT 
      p.Person_id AS Employee_id,
      p.person_name AS name,
      p.Email_id AS email,
      e2.job_roll,
      e.Entry_Time,
      e.Exit_Time
    FROM Entry_log e
    JOIN Person p ON e.Log_id = p.Person_id
    JOIN Employee e2 ON p.Person_id = e2.Employee_id
    WHERE DATE(e.Entry_Time) = CURDATE()
    ORDER BY e.Entry_Time DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.error("EMPLOYEE FETCH ERROR:", err);
      return res.status(500).json({
        message: "Error fetching employee data ❌",
        error: err.message
      });
    }

    return res.json(result);
  });

});


//SEE THE Visitor ENTERED

app.get('/visitor/all', (req, res) => {

  const query = `
    SELECT 
      p.Person_id AS Visitor_id,
      p.person_name AS name,
      p.Email_id AS email,
      v.purpose,
      v.phone_no,
      e.Entry_Time,
      e.Exit_Time
    FROM Entry_log e
    JOIN Person p ON e.Log_id = p.Person_id
    JOIN Visitor v ON p.Person_id = v.Visitor_id
    ORDER BY e.Entry_Time DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.error("VISITOR FETCH ERROR:", err);
      return res.status(500).json({
        message: "Error fetching visitor data ❌",
        error: err.message
      });
    }

    return res.json(result);
  });

});


// QR SYSTEM FOR STUDENT, FACULTY AND EMPLOYEE
app.post("/scan", (req, res) => {
  let { prn } = req.body;

  if (!prn || prn.trim() === "") {
    return res.status(400).send("PRN is required ❌");
  }

  prn = prn.trim(); // trim once

  // Step 1: Detect Person Type + Email
  const checkQuery = `
    SELECT 
      p.Person_id,
      p.person_name,
      p.Email_id,
      CASE
        WHEN s.PRN IS NOT NULL THEN 'Student'
        WHEN f.Faculty_id IS NOT NULL THEN 'Faculty'
        WHEN e.Employee_id IS NOT NULL THEN 'Employee'
        ELSE 'Unknown'
      END AS Person_type
    FROM Person p
    LEFT JOIN STUDENT s ON p.Person_id = s.PRN
    LEFT JOIN FACULTY f ON p.Person_id = f.Faculty_id
    LEFT JOIN Employee e ON p.Person_id = e.Employee_id
    WHERE p.Person_id = ?
  `;

  db.query(checkQuery, [prn], (err, result) => {
    if (err) return res.status(500).send(err);

    if (result.length === 0 || result[0].Person_type === "Unknown") {
      return res.status(404).send("Person not found ❌");
    }

    const { Person_id, person_name, Email_id, Person_type } = result[0];

    // Step 2: Check if already inside
    const checkEntry = `
      SELECT * FROM Entry_log
      WHERE Log_id = ? AND Exit_Time IS NULL
    `;

    db.query(checkEntry, [Person_id], (err2, rows) => {
      if (err2) return res.status(500).send(err2);

      if (rows.length > 0) {
        //  Already inside → suspicious
        const suspiciousQuery = `
          INSERT INTO Suspicious_Entry (Person_id, name, email, reason)
          VALUES (?, ?, ?, ?)
        `;

        db.query(
          suspiciousQuery,
          [Person_id, person_name, Email_id, "Tried re-entry without exit"],
          (err3) => {
            if (err3) return res.status(500).send(err3);

            // Stop here, don’t insert normal entry
            return res.send(
              `${person_name} (${Person_type}) ❌ Already inside (Logged as suspicious)`
            );
          }
        );

        return; // Important to stop further execution
      }

      // Normal entry
      const insertQuery = `
        INSERT INTO Entry_log (Log_id, Person_type)
        VALUES (?, ?)
      `;

      db.query(insertQuery, [Person_id, Person_type], (err4) => {
        if (err4) return res.status(500).send(err4);

        return res.send(`${person_name} (${Person_type}) ✅ entry recorded`);
      });
    });
  });
});

//ENTRY AND EXIT INTERVAL CHECK
app.post("/entries-interval", (req, res) => {
  const { startTime, endTime } = req.body;

  if (!startTime || !endTime) {
    return res.status(400).json({ message: "Start and End time required" });
  }

  const query = `
    SELECT 
      e.Entry_id,
      e.Log_id,
      p.person_name,
      e.Person_type,
      e.Entry_Time
    FROM Entry_log e
    JOIN Person p ON e.Log_id = p.Person_id
    WHERE e.Entry_Time BETWEEN ? AND ?
    ORDER BY e.Entry_Time ASC
  `;

  db.query(query, [startTime, endTime], (err, result) => {
    if (err) {
      console.error("Error:", err);
      return res.status(500).json({ error: "Database error" });
    }

    res.json({
      count: result.length,
      data: result
    });
  });
});



//SUSPECIOUS ENTRY LOG

app.get("/suspicious", (req, res) => {
  const query = `
    SELECT * FROM Suspicious_Entry
    ORDER BY attempt_time DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Database error" });
    }

    res.json(result);
  });
});


// EXIT STORE 

app.post("/exit", (req, res) => {
  let { prn } = req.body;

  // Step 0: Validate input
  if (!prn || prn.trim() === "") {
    return res.status(400).json({ message: "PRN is required ❌" });
  }

  prn = prn.trim(); // trim once

  console.log("Exit PRN:", prn);

  // Step 1: Find active entry
  const findEntryQuery = `
    SELECT * FROM Entry_log
    WHERE Log_id = ? AND Exit_Time IS NULL
    ORDER BY Entry_Time DESC
    LIMIT 1
  `;

  db.query(findEntryQuery, [prn], (err, rows) => {
    if (err) {
      console.error("SELECT ERROR:", err);
      return res.status(500).json({ message: "Server error ❌", error: err.message });
    }

    if (!rows || rows.length === 0) {
      return res.status(400).json({ message: "No active entry found ❌" });
    }

    const entryId = rows[0].Entry_id;

    // Step 2: Update exit time
    const updateExitQuery = `
      UPDATE Entry_log
      SET Exit_Time = NOW()
      WHERE Entry_id = ?
    `;

    db.query(updateExitQuery, [entryId], (err2, result) => {
      if (err2) {
        console.error("UPDATE ERROR:", err2);
        return res.status(500).json({ message: "Exit update failed ❌", error: err2.message });
      }

      //  Step 3 (Optional): Insert into history table
      const insertHistoryQuery = `
        INSERT INTO Entry_History (Log_id, Person_type, Entry_Time, Exit_Time)
        SELECT Log_id, Person_type, Entry_Time, NOW()
        FROM Entry_log
        WHERE Entry_id = ?
      `;

      db.query(insertHistoryQuery, [entryId], (err3) => {
        if (err3) {
          console.error("HISTORY INSERT ERROR:", err3);
          // Don't crash the response — just log
        }

        return res.json({ message: "Exit marked successfully 🚪" });
      });
    });
  });
});

// ENTRY HISTORY DAY WISE 
app.get("/history", (req, res) => {
  const query = `
    SELECT 
      e.Entry_id AS History_id,
      e.Log_id,
      e.Person_type,
      e.Entry_Time,
      e.Exit_Time,
      DATE(e.Entry_Time) AS entry_date
    FROM Entry_log e
    ORDER BY entry_date DESC, e.Entry_Time DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Database error" });
    }

    res.json(result);
  });
});


// Entry Log
app.get("/entries/all", (req, res) => {
  const query = `
    SELECT *
    FROM Entry_log
    ORDER BY Entry_Time DESC
  `;

  db.query(query, (err, result) => {
    if (err) {
      console.log("ERROR:", err);
      return res.status(500).json({ error: "Database error" });
    }

    res.json(result);
  });
});

app.get("/entries/active", (req, res) => {
  const { type } = req.query;

  let query = `
    SELECT * 
    FROM Entry_log
    WHERE Exit_Time IS NULL
  `;

  let countQuery = `
    SELECT COUNT(*) AS total
    FROM Entry_log
    WHERE Exit_Time IS NULL
  `;

  let params = [];
  let countParams = [];

  if (type && type !== "All") {
    query += ` AND Person_type = ?`;
    countQuery += ` AND Person_type = ?`;

    params.push(type);
    countParams.push(type);
  }

  query += ` ORDER BY Entry_Time DESC`;

  db.query(query, params, (err, result) => {
    if (err) return res.status(500).json(err);

    db.query(countQuery, countParams, (err2, countResult) => {
      if (err2) return res.status(500).json(err2);

      res.json({
        entries: result,
        total: countResult[0].total,
      });
    });
  });
});