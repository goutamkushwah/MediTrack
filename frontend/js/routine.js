const routineData = {

  Diabetes: {

    icon: "💉",

    routines: [

      {
        time: "7:00 AM",
        task: "Check Blood Sugar Level"
      },

      {
        time: "8:00 AM",
        task: "Take Metformin Medicine"
      },

      {
        time: "9:00 AM",
        task: "Healthy Breakfast"
      },

      {
        time: "1:00 PM",
        task: "Drink Water & Lunch"
      },

      {
        time: "6:00 PM",
        task: "30 Minutes Walking"
      },

      {
        time: "9:00 PM",
        task: "Night Medicine Reminder"
      }
    ]
  },

  BP: {

    icon: "❤️",

    routines: [

      {
        time: "7:30 AM",
        task: "Take BP Medicine"
      },

      {
        time: "9:00 AM",
        task: "Low Salt Breakfast"
      },

      {
        time: "1:00 PM",
        task: "Drink Water"
      },

      {
        time: "5:00 PM",
        task: "Meditation"
      },

      {
        time: "9:00 PM",
        task: "Check Blood Pressure"
      }
    ]
  },

  Asthma: {

    icon: "🫁",

    routines: [

      {
        time: "8:00 AM",
        task: "Use Inhaler"
      },

      {
        time: "10:00 AM",
        task: "Steam Breathing"
      },

      {
        time: "1:00 PM",
        task: "Drink Warm Water"
      },

      {
        time: "6:00 PM",
        task: "Breathing Exercise"
      },

      {
        time: "9:00 PM",
        task: "Night Inhaler Reminder"
      }
    ]
  }
};

const diseaseSelect =
  document.getElementById('diseaseSelect');

const routineContainer =
  document.getElementById('routineContainer');

const diseaseIcon =
  document.getElementById('diseaseIcon');

function loadRoutine(disease) {

  const data = routineData[disease];

  diseaseIcon.innerHTML = data.icon;

  document.getElementById(
    'patientDisease'
  ).innerText = disease;

  routineContainer.innerHTML = '';

  data.routines.forEach(item => {

    const card = document.createElement('div');

    card.className = 'routine-card';

    card.innerHTML = `

      <div class="left">

        <div class="time-icon">
          ⏰
        </div>

        <div class="task">

          <h3>
            ${item.task}
          </h3>

          <p>
            Reminder Time: ${item.time}
          </p>

        </div>

      </div>

      <button class="done-btn">
        Mark Done
      </button>
    `;

    routineContainer.appendChild(card);
  });
}

diseaseSelect.addEventListener(
  'change',
  () => {

    loadRoutine(diseaseSelect.value);
  }
);

loadRoutine('Diabetes');