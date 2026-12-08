# Contributions

This capstone was done solo. There is one contributor, so there is one entry.

## Holybright (GitHub: Holy-bright)

Role: Solo developer. I directed the work, ran and tested everything, and deployed it.

### What I personally did

- Chose the project. I took my earlier Python medication tracker and decided to rebuild it as a full stack app, using the skills from the library project in Weeks 1 to 5.
- Chose the Sustainable Development Goal (SDG 3) and the advanced feature (missed dose alerts), and wrote the user story with the nurse, the three time slots, and the alerts.
- Set up the environment: a new Neon database in Frankfurt, a new repository, the pinned Prisma version, and the network fixes for my Nairobi connection.
- Ran, tested, and debugged the code on my own machine. I got 66 unit tests and 25 end to end tests passing.
- Deployed the database on Neon, the API on Render, and the client on Vercel. I set the environment variables, solved the problems listed in DEPLOYMENT.md, and checked the live site.
- Fixed a login failure on the live site that came from my computer clock being about 8 hours ahead.
- Used feature branches and pull requests, and merged them myself.
- Took the screenshots, recorded the demo, and prepared the submission.

### How I used AI assistance

I used Claude, an AI assistant from Anthropic, throughout this project. Claude wrote the first version of the backend modules (patients, prescriptions, doses, and the alerts), the React client, the unit and end to end tests, and the documentation. Claude also proposed the design where a dose status is calculated from the time and the dose records, and not stored. I reviewed that approach and used it. The auth module and project setup came from my own work in Weeks 1 to 5. I ran everything Claude produced and corrected problems with my own environment and deployment.

### Parts of the project

| Area | Who did what |
|---|---|
| Backend | Code written with Claude. I ran, tested, and deployed it |
| Frontend | Code written with Claude. I ran it, tested it in the browser, and deployed it |
| Tests | Written with Claude. I ran them and got 66 unit and 25 end to end tests passing |
| Deployment | Done by me on Neon, Render, and Vercel, with Claude guiding the steps |
| Documentation | Drafted with Claude. I filled in the live links, screenshots, and the problems I hit |

### Git workflow

I worked on short feature branches and merged them into main through pull requests. I reviewed my own diffs before merging.

### Peer evaluation

Not applicable. There are no teammates to rate.
