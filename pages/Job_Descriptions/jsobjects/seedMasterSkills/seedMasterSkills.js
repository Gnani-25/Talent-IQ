export default {

  async seed() {
    try {

      const skills = [
        { name: "python" },
        { name: "java" },
        { name: "javascript" },
        { name: "typescript" },
        { name: "c" },
        { name: "c++" },
        { name: "c#" },
        { name: "go" },
        { name: "rust" },
        { name: "kotlin" },
        { name: "swift" },
        { name: "php" },
        { name: "ruby" },

        { name: "html" },
        { name: "css" },
        { name: "react" },
        { name: "angular" },
        { name: "vue" },
        { name: "next.js" },
        { name: "redux" },
        { name: "tailwind css" },
        { name: "bootstrap" },

        { name: "node.js" },
        { name: "express.js" },
        { name: "spring boot" },
        { name: "django" },
        { name: "flask" },
        { name: "fastapi" },
        { name: "laravel" },
        { name: "asp.net" },

        { name: "mysql" },
        { name: "postgresql" },
        { name: "mongodb" },
        { name: "sqlite" },
        { name: "oracle" },
        { name: "redis" },
        { name: "cassandra" },
        { name: "firebase" },

        { name: "aws" },
        { name: "azure" },
        { name: "gcp" },
        { name: "docker" },
        { name: "kubernetes" },
        { name: "jenkins" },
        { name: "github actions" },
        { name: "terraform" },

        { name: "machine learning" },
        { name: "deep learning" },
        { name: "nlp" },
        { name: "computer vision" },
        { name: "pandas" },
        { name: "numpy" },
        { name: "tensorflow" },
        { name: "pytorch" },
        { name: "scikit-learn" },
        { name: "data analysis" },

        { name: "git" },
        { name: "github" },
        { name: "gitlab" },
        { name: "postman" },
        { name: "linux" },
        { name: "rest api" },
        { name: "graphql" },
        { name: "microservices" },

        { name: "data structures" },
        { name: "algorithms" },
        { name: "object oriented programming" },
        { name: "operating systems" },
        { name: "computer networks" },
        { name: "database management systems" },
        { name: "system design" },
        { name: "distributed systems" },

        { name: "software engineering" },
        { name: "design patterns" },
        { name: "compiler design" },
        { name: "theory of computation" },

        { name: "communication" },
        { name: "teamwork" },
        { name: "leadership" },
        { name: "problem solving" },
        { name: "critical thinking" },
        { name: "time management" },

        { name: "adaptability" },
        { name: "collaboration" },
        { name: "decision making" },
        { name: "conflict resolution" },
        { name: "creativity" },

        { name: "work ethic" },
        { name: "attention to detail" },
        { name: "interpersonal skills" },
        { name: "analytical thinking" }
      ];

      await seed_master_skills.run({
        skills: JSON.stringify(skills)
      });

      showAlert("Master skills seeded successfully", "success");

    } catch (e) {
      console.error(e);
      showAlert("Seeding failed", "error");
    }
  }

};