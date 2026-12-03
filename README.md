
<div align="center">

<img src="public/logos/Logo%20for%20Trademark.PNG" alt="Pleasant Grove Farms Logo" width="280">

# Sills Farm System Revamp

### Modernizing Agricultural Business Management

A modern web-based business management system developed for Pleasant Grove Farms by **Project DREAM**.

**California State University, Sacramento**

**CSC 190/191 Senior Project | 2026–2027**

<br>

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![Microsoft Azure](https://img.shields.io/badge/Microsoft_Azure-0078D4?style=for-the-badge)

![GitHub](https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white)
![Jira](https://img.shields.io/badge/Jira-0052CC?style=for-the-badge&logo=jira&logoColor=white)
![Figma](https://img.shields.io/badge/Figma-F24E1E?style=for-the-badge&logo=figma&logoColor=white)

![Project Status](https://img.shields.io/badge/Project_Status-In_Development-blue)
![Target Completion](https://img.shields.io/badge/Target_Completion-May_2027-green)

</div>

---

## Table of Contents

- [Project Overview](#project-overview)
- [Project Objectives](#project-objectives)
- [System Features](#system-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Database Design](#database-design)
- [User Interface and Prototypes](#user-interface-and-prototypes)
- [Development Status](#development-status)
- [Project Timeline](#project-timeline)
- [Developer Instructions](#developer-instructions)
- [Testing](#testing)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Development Team](#development-team)
- [Project Disclaimer](#project-disclaimer)
- [Acknowledgments](#acknowledgments)

---

## Project Overview

The Sills Farm System Revamp is a software modernization project developed for Pleasant Grove Farms, a third-generation agricultural business located in Northern California.

Pleasant Grove Farms currently relies on a legacy Microsoft Access and Visual Basic for Applications (VBA) business management system built using technology from the early 2000s. Although the existing system supports daily business operations, its aging architecture presents challenges involving maintainability, security, scalability, and compatibility with modern technology.

Project DREAM aims to modernize the existing business management system by developing a full-stack web application that preserves essential business functionality while improving usability, security, reliability, and long-term maintainability.

The proposed system utilizes a centralized, cloud-hosted relational database to support multiple users and provide authorized employees with access to shared business information through a modern web interface.

---

## Project Objectives

- Modernize the existing Microsoft Access and VBA business management system.
- Develop an intuitive and consistent user interface based on approved Figma designs.
- Implement secure authentication and role-based access control.
- Support concurrent access by multiple authorized users.
- Transition business data to a centralized relational database.
- Preserve existing business operations and reporting capabilities.
- Introduce user administration and activity history functionality.
- Improve system security, reliability, and maintainability.
- Establish a scalable foundation for future development.

---

## System Features

The system is designed to support the following business and administrative functions.

| Business Module | Description |
|---|---|
| Customers | Manage customer information and business records. |
| Vendors | Manage vendor information and associated records. |
| Products | Maintain product information and pricing. |
| Inventory | Track inventory, production, and available stock. |
| Bagging | Manage bagging operations and related inventory records. |
| Orders | Create and manage customer orders. |
| Invoices | Generate and manage customer invoices. |
| Accounts Receivable | Track customer payments and outstanding balances. |
| Accounts Payable | Manage vendor bills and payment obligations. |
| Banking and Finance | Manage banking and financial records. |
| Employees and Payroll | Maintain employee information and payroll operations. |
| Reporting | Generate reports supporting business operations. |
| Federal Reporting | Support W-2, 1099, 940, and 943 reporting. |
| User Management | Allow administrators to create and manage user accounts. |
| Activity History | Track system activity and administrative actions. |
| Authentication | Provide secure login and role-based access control. |

These features represent the overall project scope. Individual modules are at different stages of development.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| JavaScript | Primary programming language |
| React | Component-based user interface |
| Next.js | Full-stack web application framework |
| Tailwind CSS | Responsive interface styling |
| Lucide React | Application icons |
| PostgreSQL | Centralized relational database |
| Prisma | Object-relational mapping and database access |
| Microsoft Azure | Cloud database hosting and planned application hosting |
| Figma | User interface design and prototyping |
| Jira | Agile project management and sprint planning |
| Git | Source code version control |
| GitHub | Repository hosting and team collaboration |
| Visual Studio Code | Application development environment |

---

## System Architecture

The Sills Farm System Revamp utilizes a full-stack web architecture that separates the user interface, server-side application logic, and database access.

Users interact with the system through a web browser. The Next.js application handles user requests, business operations, authentication, and authorization. Prisma provides an interface between the application and the centralized PostgreSQL database hosted on Microsoft Azure.

<div align="center">

<img src="public/logos/pictures/systemArchitecture.png" alt="Sills Farm System Architecture Diagram" width="650">

<p><em>Figure 1. High-level system architecture.</em></p>

</div>

The application is currently developed and tested locally while utilizing a cloud-hosted development database. Production application hosting and deployment are planned for CSC 191.

---

## Database Design

The system utilizes PostgreSQL as its relational database management system, with Prisma providing database access and schema management.

The relational database architecture supports structured business records, relationships between business entities, data integrity, and shared access by authorized users.

The following Entity Relationship Diagram (ERD) illustrates selected business entities and their relationships within the current development database.

<div align="center">

<a href="public/logos/pictures/ERD.png">
  <img src="public/logos/pictures/ERD.png" alt="Database Entity Relationship Diagram" width="100%">
</a>

<p><em>Figure 2. Entity Relationship Diagram of selected business entities.</em></p>

</div>

The diagram represents a portion of the current database schema, including order management, pricing, inventory, production, and bagging operations.

The database design will continue to evolve as additional business functionality is implemented throughout CSC 191.

---

## User Interface and Prototypes

The application interface was designed using Figma before implementation. The redesigned interface aims to provide a consistent, accessible, and intuitive experience while preserving the business workflows required by Pleasant Grove Farms.

### From Design to Implementation

The following comparison demonstrates the transition from the original Figma dashboard prototype to the implemented web application.

| Figma Prototype | Implemented Application |
| :---: | :---: |
| <a href="public/logos/pictures/figmaMainDashboard.png"><img src="public/logos/pictures/figmaMainDashboard.png" alt="Figma Main Dashboard Prototype" width="450"></a> | <a href="public/logos/pictures/mainDashboardPicture.png"><img src="public/logos/pictures/mainDashboardPicture.png" alt="Implemented Main Dashboard" width="450"></a> |
| Original dashboard design created in Figma | Implemented dashboard using Next.js, React, and Tailwind CSS - Updated With Client Feedback|

<div align="center">

<p><em>Figure 3. Comparison of the dashboard prototype and implemented application.</em></p>

</div>

### Authentication Interface

The application provides a dedicated login interface through which authorized employees and administrators can access the business management system.

<div align="center">

<a href="public/logos/pictures/loginScreen.png">
  <img src="public/logos/pictures/loginScreen.png" alt="Application Login Screen" width="850">
</a>

<p><em>Figure 4. Implemented application login screen.</em></p>

</div>

---

## Development Status

**Current Phase: CSC 190 - Fall 2026**

The initial development phase focuses on project planning, requirements analysis, interface design, application architecture, database integration, and the implementation of foundational business functionality.

### CSC 190 Progress

- Project requirements and product charter development.
- Agile project planning and sprint management using Jira.
- User interface design and prototyping using Figma.
- Next.js application structure and navigation.
- Main dashboard and shared interface components.
- PostgreSQL development database hosted on Microsoft Azure.
- Prisma database integration.
- User authentication and session management.
- Role-based access control.
- Administrative user management.
- API request throttling for selected sensitive endpoints.
- Initial implementation of business management modules.
- Email management and secure password recovery.
- Customer product list functionality.
- Banking overview functionality.
- Processing inventory functionality.
- Order details functionality.

### CSC 191 Development Goals

The second development phase will focus on completing the remaining business functionality, integrating application modules, validating system behavior, conducting testing, and preparing the system for deployment and client delivery.

**Anticipated Project Completion: May 2027**

---


## Project Timeline

Project DREAM follows an Agile development methodology, utilizing Jira to manage user stories, sprint assignments, development priorities, and project milestones.

During CSC 190, the team established the application's architecture, database infrastructure, user interface, security features, and initial business functionality.

During CSC 191, the team will focus on completing the remaining business modules, validating functionality with Pleasant Grove Farms, migrating legacy business data, and preparing the application for production deployment.

### CSC 191 - Spring 2027 Roadmap

| Sprint / Phase | Estimated Period | Planned Deliverables | Jira Stories |
|---|---|---|---:|
| Project Planning | Late January 2027 | Review remaining backlog, confirm requirements, and refine development estimates. | TBD |
| Sprint 5 | Early February 2027 | Invoice details, invoice view, customer creation, customer price lists, unpaid invoices, ledger accounts, bank accounts, and 1099 reporting. | 8 |
| Sprint 6 | Late February 2027 | Sale items, payment history, deposit receivables, and W-2 reporting. | 4 |
| Sprint 7 | Early March 2027 | Sale item pricing, paid invoices, bank reconciliation, and Form 940 reporting. Begin data migration preparation. | 4 |
| Sprint 8 | Late March 2027 | Shipping costs, customer contacts, and Form 943 reporting. Begin trial data migration and validation. | 3 |
| Sprint 9 | Early April 2027 | Bank accounting functionality, Activity History, and completion of remaining scheduled features. | 2 |
| Integration and Validation | April 2027 | Business module integration, legacy data migration, client feedback, system testing, and defect resolution. | TBD |
| Production Deployment | May 2027 | Production infrastructure configuration, final testing, and application deployment. | TBD |
| Final Project Delivery | May 2027 | Client acceptance, final documentation, and project handoff. | TBD |

### Key Project Milestones

- Complete the remaining business management and administrative functionality.
- Implement federal reporting for Forms 1099, W-2, 940, and 943.
- Validate implemented business workflows with Pleasant Grove Farms.
- Begin legacy data migration preparation during Sprints 7 and 8.
- Target completion of scheduled feature development by the end of Sprint 9.
- Complete system integration, testing, and client acceptance.
- Deploy and deliver the completed business management system by May 2027.

### Timeline Considerations

The roadmap is based on the current Jira product backlog and represents the team's anticipated development schedule for CSC 191.

The estimated completion periods are based on the current distribution of user stories across Sprints 5–9 and the team's planned two-week sprint cadence. Individual story point estimates will be assigned during sprint planning at the beginning of each respective sprint.

The team aims to complete feature development ahead of schedule where possible, allowing additional time for data migration, system testing, client feedback, and deployment preparation.

Sprint assignments and milestone dates may be adjusted based on implementation complexity, client requirements, team progress, and additional user stories identified during development.

**Currently Scheduled CSC 191 User Stories:** 21

**Target Feature Completion:** End of Sprint 9

**Anticipated Final Project Delivery:** May 2027

---


## Developer Instructions

Detailed developer documentation will be completed during CSC 191.

### Prerequisites

- Node.js 20.9 or newer, using a supported release
- npm
- Git
- Access to an authorized development PostgreSQL database
- Required application environment configuration

### Basic Installation

Clone the repository:

```bash
git clone https://github.com/JunaydShafi/Sills-Farm-System-Revamp.git
cd Sills-Farm-System-Revamp
```

Install project dependencies:

```bash
npm ci
```

Configure the required environment variables and development database connection using the authorized configuration provided to project developers.

Start the development server:

```bash
npm run dev
```

Open the application in your browser:

[http://localhost:3000](http://localhost:3000)

### Future Documentation

The following developer instructions will be expanded during CSC 191:

- Environment configuration
- Database setup and Prisma configuration
- Application structure
- Development workflows
- Database maintenance
- Troubleshooting procedures

Database credentials, application secrets, and other confidential configuration values must not be committed to the repository.

---

## Testing

> **Documentation Placeholder - CSC 191**

Detailed testing documentation will be developed during CSC 191.

This section will include:

- Unit testing
- Functional testing
- Integration testing
- Database validation
- Authentication and authorization testing
- Security testing
- User acceptance testing
- Test procedures and results

---

## Deployment

> **Documentation Placeholder - CSC 191**

Production deployment documentation will be developed during CSC 191.

This section will include:

- Microsoft Azure infrastructure configuration
- Application hosting
- Production database configuration
- Environment variable configuration
- Legacy data migration procedures
- Application deployment instructions
- Backup and recovery procedures
- System maintenance

---

## Contributing

Project DREAM utilizes feature branches, GitHub pull requests, and Jira user stories to support collaborative software development.

Team members should:

1. Update their local main branch before starting new development.
2. Create a dedicated feature branch for their assigned user story or task.
3. Implement and test their assigned functionality.
4. Commit changes with descriptive commit messages.
5. Push their feature branch to GitHub.
6. Create a pull request for review.
7. Merge approved changes into the main branch.

For additional development guidelines, refer to the **Project DREAM Developer Setup & Collaboration Guide**, shared internally with team members.

---

## Development Team

<div align="center">

<img src="public/logos/ProjectDREAMLogo.png" alt="Project DREAM Team Logo" width="400">

### Project DREAM

**California State University, Sacramento**

Department of Computer Science

CSC 190/191 Senior Project

</div>

| Team Member | Role |
|---|---|
| Junayd Shafi | Team Leader / Software Developer |
| Peter | Software Developer |
| Reymond | Software Developer |
| Araiz | Software Developer |
| Derick | Software Developer |
| Christian | Software Developer |

**Project Advisor:** Bonaventure Molokwu

**Client / Product Owner:** Edward M. Sills

**Client Organization:** Pleasant Grove Farms

---

## Project Disclaimer

This project is being developed for educational purposes as part of California State University, Sacramento's Computer Science Senior Project program in collaboration with Pleasant Grove Farms.

The repository is intended to contain application source code, development resources, and project documentation.

Confidential business information, employee records, financial data, production credentials, and other sensitive information must not be committed to the repository.

---

## Acknowledgments

Project DREAM would like to thank Edward M. Sills and Pleasant Grove Farms for providing the opportunity to modernize their existing business management system.

We also thank our project advisor, Bonaventure Molokwu, and the Sacramento State Computer Science faculty for their guidance and support throughout the development process.

---

<div align="center">

<img src="public/logos/greenLogoTractor.png" alt="Pleasant Grove Farms Tractor Logo" width="80">

**Sills Farm System Revamp**

Developed by Project DREAM

California State University, Sacramento

2026–2027

</div>
