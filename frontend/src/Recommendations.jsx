import {
  BrainCircuit,
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  Code2,
  ShieldCheck
} from "lucide-react";

function getRecommendation(change) {
  const message = String(change.message || "").toLowerCase();

  if (message.includes("endpoint removed")) {
    return {
      impact: "Existing clients may receive 404 errors.",
      solution: "Restore the endpoint or maintain a versioned legacy endpoint during migration.",
      example: "GET /v1/resource\nGET /v2/resource"
    };
  }

  if (message.includes("method removed")) {
    return {
      impact: "Existing HTTP operations may fail.",
      solution: "Restore the removed method or provide a documented replacement with a migration period.",
      example: "POST /v1/resource\nPOST /v2/resource"
    };
  }

  if (
    message.includes("became required") ||
    message.includes("new required")
  ) {
    return {
      impact: "Previously valid client requests may be rejected.",
      solution: "Keep the field optional in the existing API version or introduce the requirement in a new version.",
      example: JSON.stringify({
        required: false
      }, null, 2)
    };
  }

  if (
    message.includes("type changed") ||
    message.includes("data type")
  ) {
    return {
      impact: "Clients may experience validation or serialization errors.",
      solution: "Preserve the original data type or introduce a separate versioned field.",
      example: JSON.stringify({
        legacy_id: 101,
        new_id: "101"
      }, null, 2)
    };
  }

  if (message.includes("response property removed")) {
    return {
      impact: "Client applications may depend on the removed response field.",
      solution: "Preserve the original response property until consumers have migrated.",
      example: JSON.stringify({
        legacy_field: "preserved",
        new_field: "updated"
      }, null, 2)
    };
  }

  if (message.includes("enum")) {
    return {
      impact: "Existing values or client-side enum handling may become incompatible.",
      solution: "Preserve the previous contract or version the changed enum and update consumers.",
      example: null
    };
  }

  if (message.includes("parameter removed")) {
    return {
      impact: "Existing client requests may behave differently.",
      solution: "Continue supporting the old parameter during a documented migration period.",
      example: null
    };
  }

  if (message.includes("response status removed")) {
    return {
      impact: "Client status-code handling may no longer work as expected.",
      solution: "Review existing response contracts and update client integration tests.",
      example: null
    };
  }

  if (message.includes("content type removed")) {
    return {
      impact: "Clients using the removed media type may fail.",
      solution: "Continue supporting the original content type or provide a migration path.",
      example: null
    };
  }

  return {
    impact: "This change may affect existing API consumers.",
    solution: "Review the changed contract, preserve backward compatibility where possible and run integration tests.",
    example: null
  };
}

export default function Recommendations({ results }) {
  if (!results || !Array.isArray(results.changes)) {
    return null;
  }

  const changes = results.changes;

  return (
    <section className="recommendation-section">

      <p className="recommendation-label">
        04 - INTELLIGENT RECOMMENDATION ENGINE
      </p>

      <div className="recommendation-heading">
        <BrainCircuit size={36} />
        <h2>Smart Recommendations</h2>
      </div>

      <p className="recommendation-description">
        Understand compatibility risks and discover
        suggested migration solutions.
      </p>

      <div className="recommendation-stats">
        <div>
          <Lightbulb size={26} />
          <p>Suggested Solutions</p>
          <h3>{changes.length}</h3>
        </div>

        <div>
          <ShieldCheck size={26} />
          <p>Migration Priority</p>
          <h3>{results.riskLevel || "UNKNOWN"}</h3>
        </div>
      </div>

      {changes.length === 0 && (
        <div className="recommendation-card">
          <CheckCircle size={28} />
          <h3>No issues detected</h3>
          <p>
            Continue testing before deploying the updated API.
          </p>
        </div>
      )}

      {changes.map((change, index) => {
        const advice = getRecommendation(change);

        return (
          <article
            className="recommendation-card"
            key={index}
          >
            <div className="recommendation-severity">
              <AlertTriangle size={18} />
              {change.severity || "UNKNOWN"} ISSUE
            </div>

            <h3>{change.message}</h3>

            <div className="recommendation-detail">
              <h4>Impact Analysis</h4>
              <p>{advice.impact}</p>
            </div>

            <div className="recommendation-detail">
              <h4>Recommended Solution</h4>
              <p>{advice.solution}</p>
            </div>

            {advice.example && (
              <div className="recommendation-code">
                <h4>
                  <Code2 size={18} />
                  Illustrative Example
                </h4>

                <pre>{advice.example}</pre>
              </div>
            )}
          </article>
        );
      })}

      <p className="recommendation-footer">
        RULE-BASED ENGINE | Suggestions require developer review.
      </p>

    </section>
  );
}
